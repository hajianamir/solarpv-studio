import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import {decodeExactReferenceValue} from './physics-reference-exact-codec';

export interface FormulaUnit {
  formulaId: string;
  sourceFile: string;
  functionName: string;
  ownerPath: string;
  expression: string;
  nodeStart: number;
  nodeEnd: number;
}

export interface PhysicsReferenceRecord {
  formulaId: string;
  fixtureFile: string;
  productionExport: string;
  referenceTitle: string;
  referenceUrl: string;
  referenceVersion: string;
  referenceLocator: string;
}

type ReferenceSensitivityStrategy = 'arraybuffer-byte-shortfall-v1';

interface PhysicsReferenceFixture {
  schemaVersion?: number;
  formulaId?: string;
  independentOfImplementation?: boolean;
  productionExport?: string;
  inputs?: unknown[];
  expected?: unknown;
  expectedError?: { name: string; message: string };
  independentErrorJustification?: string;
  sensitivityStrategy?: ReferenceSensitivityStrategy;
  independentSensitivityJustification?: string;
  expectedEncoding?: 'js-undefined-v1' | 'js-exact-values-v1';
  inputsEncoding?: 'js-exact-values-v1';
  independentCalculation?: string;
  tolerances?: { absolute?: number; relative?: number };
  referenceSource?: { title?: string; url?: string; version?: string; locator?: string };
}

function isArithmeticOperator(kind: ts.SyntaxKind): boolean {
  return [
    ts.SyntaxKind.PlusToken,
    ts.SyntaxKind.MinusToken,
    ts.SyntaxKind.AsteriskToken,
    ts.SyntaxKind.SlashToken,
    ts.SyntaxKind.PercentToken,
    ts.SyntaxKind.AsteriskAsteriskToken,
    ts.SyntaxKind.LessThanLessThanToken,
    ts.SyntaxKind.GreaterThanGreaterThanToken,
    ts.SyntaxKind.GreaterThanGreaterThanGreaterThanToken,
    // Compound assignments are calculation mutations too. Omitting these lets
    // `sum += term` change to `sum -= term` without changing the AST unit.
    ts.SyntaxKind.PlusEqualsToken,
    ts.SyntaxKind.MinusEqualsToken,
    ts.SyntaxKind.AsteriskEqualsToken,
    ts.SyntaxKind.SlashEqualsToken,
    ts.SyntaxKind.PercentEqualsToken,
    ts.SyntaxKind.AsteriskAsteriskEqualsToken,
    ts.SyntaxKind.LessThanLessThanEqualsToken,
    ts.SyntaxKind.GreaterThanGreaterThanEqualsToken,
    ts.SyntaxKind.GreaterThanGreaterThanGreaterThanEqualsToken,
    ts.SyntaxKind.AmpersandEqualsToken,
    ts.SyntaxKind.BarEqualsToken,
    ts.SyntaxKind.CaretEqualsToken,
    ts.SyntaxKind.AmpersandAmpersandEqualsToken,
    ts.SyntaxKind.BarBarEqualsToken,
    ts.SyntaxKind.QuestionQuestionEqualsToken,
  ].includes(kind);
}

function isComparisonOperator(kind: ts.SyntaxKind): boolean {
  return [
    ts.SyntaxKind.LessThanToken,
    ts.SyntaxKind.LessThanEqualsToken,
    ts.SyntaxKind.GreaterThanToken,
    ts.SyntaxKind.GreaterThanEqualsToken,
    ts.SyntaxKind.EqualsEqualsToken,
    ts.SyntaxKind.EqualsEqualsEqualsToken,
    ts.SyntaxKind.ExclamationEqualsToken,
    ts.SyntaxKind.ExclamationEqualsEqualsToken,
  ].includes(kind);
}

function isFormulaHelperCall(node: ts.Node): node is ts.CallExpression {
  if (!ts.isCallExpression(node)) return false;
  if (ts.isPropertyAccessExpression(node.expression) && node.expression.expression.getText() === 'Math') return true;
  const calleeName = ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : ts.isIdentifier(node.expression) ? node.expression.text : '';
  return /^(?:calculate|compute|solve|evaluate|derive|integrate|simulate|estimate|analyze|interpolate|newton|lambert|fresnel|sverak)/i.test(calleeName);
}

function containsFormulaMaterial(node: ts.Node): boolean {
  if (ts.isNumericLiteral(node) || isFormulaHelperCall(node)) return true;
  if (ts.isBinaryExpression(node) && (isArithmeticOperator(node.operatorToken.kind) || isComparisonOperator(node.operatorToken.kind))) return true;
  let found = false;
  ts.forEachChild(node, (child) => { if (!found) found = containsFormulaMaterial(child); });
  return found;
}

function isFormulaExpression(node: ts.Node): boolean {
  if (ts.isBinaryExpression(node)) {
    return isArithmeticOperator(node.operatorToken.kind) || isComparisonOperator(node.operatorToken.kind);
  }
  if (ts.isPrefixUnaryExpression(node)) {
    return [ts.SyntaxKind.MinusToken, ts.SyntaxKind.PlusToken, ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(node.operator);
  }
  if (ts.isPostfixUnaryExpression(node)) {
    return node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken;
  }
  if (ts.isConditionalExpression(node)) return containsFormulaMaterial(node);
  return isFormulaHelperCall(node);
}

function normalizeExpression(expression: string): string {
  return expression.replace(/\s+/g, '');
}

export function extractFormulaUnits(sourceFile: string, source: string): FormulaUnit[] {
  const ast = ts.createSourceFile(sourceFile, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const byOwner = new Map<string, { functionName: string; occurrences: Array<{ expression: string; nodeStart: number; nodeEnd: number }> }>();
  const ownerPathStack: string[] = [];
  const functionNameStack: string[] = [];
  const currentOwnerPath = (): string => ownerPathStack.join('.') || '<module>';
  const currentFunctionName = (): string => functionNameStack.at(-1) ?? '<module>';

  // Narrow display context, not a general string-literal exemption. Keep the
  // conditional's predicate under formula detection, but not its prose payload.
  const isSnowDescription = (node: ts.Node): node is ts.ConditionalExpression => {
    if (sourceFile !== 'src/engine/waterfallLossEngine.ts' || !ts.isConditionalExpression(node)
      || !ts.isStringLiteral(node.whenTrue) || !ts.isStringLiteral(node.whenFalse)) return false;
    const call = node.parent;
    if (!ts.isCallExpression(call) || !ts.isIdentifier(call.expression) || call.expression.text !== 'addStage'
      || !ts.isStringLiteral(call.arguments[0]) || call.arguments[0].text !== 'snow'
      || ![4, 5].includes(call.arguments.indexOf(node))) return false;
    const statement = call.parent;
    if (!ts.isExpressionStatement(statement) || !ts.isBlock(statement.parent)) return false;
    const body = statement.parent;
    const owner = body.parent;
    if (!ts.isFunctionDeclaration(owner) || owner.name?.text !== 'computeWaterfallLosses'
      || owner.parent !== ast) return false;
    const bindings = body.statements.filter(ts.isVariableStatement)
      .flatMap(s => [...s.declarationList.declarations])
      .filter(d => ts.isIdentifier(d.name) && d.name.text === 'addStage');
    if (bindings.length !== 1) return false;
    const declaration = bindings[0];
    if (!(declaration.parent.flags & ts.NodeFlags.Const) || !declaration.initializer
      || !ts.isArrowFunction(declaration.initializer)) return false;
    const helper = declaration.initializer;
    // The two parameters may only flow into their corresponding display fields.
    for (const [index, field] of [[4, 'descriptionFa'], [5, 'descriptionEn']] as const) {
      const parameter = helper.parameters[index];
      if (!parameter || !ts.isIdentifier(parameter.name)) return false;
      const name = parameter.name.text;
      let uses = 0;
      let safe = true;
      const inspect = (child: ts.Node): void => {
        if (ts.isIdentifier(child) && child.text === name) {
          uses++;
          const parent = child.parent;
          if (!ts.isPropertyAssignment(parent) || parent.initializer !== child
            || !ts.isIdentifier(parent.name) || parent.name.text !== field) safe = false;
        }
        ts.forEachChild(child, inspect);
      };
      inspect(helper.body);
      if (!safe || uses !== 1) return false;
    }
    return true;
  };

  const addExpression = (node: ts.Node, expression: string): void => {
    const normalized = normalizeExpression(expression);
    if (!normalized) return;
    const ownerPath = currentOwnerPath();
    const owner = byOwner.get(ownerPath) ?? { functionName: currentFunctionName(), occurrences: [] };
    owner.occurrences.push({ expression: normalized, nodeStart: node.getStart(ast), nodeEnd: node.getEnd() });
    byOwner.set(ownerPath, owner);
  };

  const visit = (node: ts.Node): void => {
    let pushedFunction = false;
    let pushedOwnerPath = false;
    if (ts.isClassDeclaration(node) || ts.isClassExpression(node)) {
      ownerPathStack.push(`@class:${node.name?.text ?? '<anonymous>'}`);
      pushedOwnerPath = true;
    } else if (ts.isMethodDeclaration(node) || ts.isConstructorDeclaration(node) || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) {
      const name = node.name?.getText(ast) ?? '<anonymous-method>';
      ownerPathStack.push(`@method:${name}`);
      functionNameStack.push(name);
      pushedFunction = true;
      pushedOwnerPath = true;
    } else if (ts.isFunctionDeclaration(node)) {
      const name = node.name?.text ?? '<anonymous-function>';
      ownerPathStack.push(name);
      functionNameStack.push(name);
      pushedFunction = true;
      pushedOwnerPath = true;
    } else if (ts.isVariableDeclaration(node) && node.initializer && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))) {
      const name = node.name.getText(ast);
      ownerPathStack.push(name);
      functionNameStack.push(name);
      pushedFunction = true;
      pushedOwnerPath = true;
    }

    if (isFormulaExpression(node)) {
      const parent = node.parent;
      // Keep maximal expressions, not every nested operator; each changed equation
      // or threshold receives its own content-addressed fixture obligation.
      if (!isSnowDescription(node) && (!parent || !isFormulaExpression(parent) || isSnowDescription(parent))) {
        addExpression(node, node.getText(ast));
      }
    } else if (ts.isNumericLiteral(node)) {
      let ancestor: ts.Node | undefined = node.parent;
      let covered = false;
      while (ancestor && !ts.isSourceFile(ancestor)) {
        if (isFormulaExpression(ancestor)) {
          covered = true;
          break;
        }
        if (ts.isFunctionLike(ancestor) && ancestor !== node.parent) break;
        ancestor = ancestor.parent;
      }
      if (!covered) {
        const parentText = node.parent ? normalizeExpression(node.parent.getText(ast)) : node.getText(ast);
        addExpression(node, `literal:${parentText}`);
      }
    }

    ts.forEachChild(node, visit);
    if (pushedOwnerPath) ownerPathStack.pop();
    if (pushedFunction) functionNameStack.pop();
  };
  visit(ast);

  const units: FormulaUnit[] = [];
  for (const [ownerPath, { functionName, occurrences: formulaOccurrences }] of byOwner) {
    const occurrences = new Map<string, number>();
    for (const formulaOccurrence of formulaOccurrences) {
      const { expression, nodeStart, nodeEnd } = formulaOccurrence;
      const occurrence = occurrences.get(expression) ?? 0;
      occurrences.set(expression, occurrence + 1);
      const hash = createHash('sha256').update(`${ownerPath}\n${expression}\noccurrence:${occurrence}`).digest('hex').slice(0, 12);
      units.push({
        formulaId: `${sourceFile}#${ownerPath}#${hash}`,
        sourceFile,
        functionName,
        ownerPath,
        expression,
        nodeStart,
        nodeEnd,
      });
    }
  }
  return units.sort((a, b) => a.formulaId.localeCompare(b.formulaId));
}

export function changedFormulaUnits(sourceFile: string, before: string, after: string): FormulaUnit[] {
  const beforeIds = new Set(extractFormulaUnits(sourceFile, before).map((unit) => unit.formulaId));
  const afterUnits = extractFormulaUnits(sourceFile, after);
  // New or altered expressions receive new content-addressed IDs. Removed equations
  // do not need an independent output fixture; any replacement/addition does.
  return afterUnits.filter((unit) => !beforeIds.has(unit.formulaId)).sort((a, b) => a.formulaId.localeCompare(b.formulaId));
}

export function validateEvidenceRecords(
  requiredFormulaIds: string[],
  records: PhysicsReferenceRecord[],
): string[] {
  const errors: string[] = [];
  const recordsById = new Map<string, PhysicsReferenceRecord[]>();
  for (const record of records) recordsById.set(record.formulaId, [...(recordsById.get(record.formulaId) ?? []), record]);
  for (const [formulaId, matching] of recordsById) {
    if (matching.length !== 1) errors.push(`${formulaId}: duplicate independent-reference fixture records (${matching.length})`);
  }

  for (const formulaId of requiredFormulaIds) {
    const matching = recordsById.get(formulaId) ?? [];
    if (matching.length !== 1) {
      errors.push(`${formulaId}: expected exactly one independent reference fixture record, found ${matching.length}`);
      continue;
    }
    const record = matching[0];
    if (!record.referenceTitle.trim()) errors.push(`${formulaId}: referenceTitle is required`);
    if (!/^https:\/\//i.test(record.referenceUrl)) errors.push(`${formulaId}: referenceUrl must use HTTPS`);
    if (!record.referenceVersion.trim()) errors.push(`${formulaId}: referenceVersion/edition is required`);
    if (!record.referenceLocator.trim()) errors.push(`${formulaId}: section/table/page/equation locator is required`);
    if (!record.fixtureFile.startsWith('scripts/fixtures/physics/')) errors.push(`${formulaId}: fixtureFile must be under scripts/fixtures/physics/`);
    if (!/^[$A-Z_a-z][$\w]*$/.test(record.productionExport)) errors.push(`${formulaId}: productionExport must be a named JavaScript export`);
    const [, formulaOwner] = formulaId.split('#');
    if (!formulaOwner || record.productionExport !== formulaOwner) {
      errors.push(`${formulaId}: productionExport must equal the function owner encoded in the formulaId (${formulaOwner ?? 'missing'})`);
    }
  }
  return errors;
}

function readEvidenceManifest(): PhysicsReferenceRecord[] {
  const manifestPath = 'scripts/physics-reference-evidence.json';
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as { schemaVersion?: number; fixtures?: PhysicsReferenceRecord[] };
  assert.equal(manifest.schemaVersion, 1, `${manifestPath}: schemaVersion must be 1`);
  assert.ok(Array.isArray(manifest.fixtures), `${manifestPath}: fixtures must be an array`);
  return manifest.fixtures;
}

function git(args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function getBeforeSource(baseRef: string, sourceFile: string): string {
  try {
    return execFileSync('git', ['show', `${baseRef}:${sourceFile}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    return '';
  }
}

function safeRepoPath(repoPath: string): boolean {
  return !path.isAbsolute(repoPath) && !repoPath.split(/[\\/]/).includes('..') && fs.existsSync(repoPath);
}

/** Lossless fixture representation; never omits a key or relaxes numeric checks. */
export function decodeReferenceExpected(value:unknown):unknown {
  if(Array.isArray(value))return value.map(decodeReferenceExpected);
  if(value!==null&&typeof value==='object'){
    const object=value as Record<string,unknown>;
    if(Object.hasOwn(object,'$undefined')){
      assert.deepEqual(Object.keys(object),['$undefined'],'Undefined marker must be exact');
      assert.equal(object.$undefined,true,'Invalid undefined marker');return undefined;
    }
    return Object.fromEntries(Object.entries(object).map(([key,v])=>[key,decodeReferenceExpected(v)]));
  }
  return value;
}

export function assertReferenceValue(actual: unknown, expected: unknown, absolute: number, relative: number, location = '$'): void {
  if (typeof expected === 'number') {
    assert.ok(typeof actual === 'number' && Number.isFinite(actual), `${location}: production output must be a finite number`);
    const allowed = absolute + relative * Math.abs(expected);
    assert.ok(Math.abs(actual - expected) <= allowed, `${location}: expected ${expected} ± ${allowed}, received ${actual}`);
    return;
  }
  if (Array.isArray(expected)) {
    assert.ok(Array.isArray(actual), `${location}: expected an array`);
    assert.equal(actual.length, expected.length, `${location}: array length mismatch`);
    expected.forEach((value, index) => assertReferenceValue(actual[index], value, absolute, relative, `${location}[${index}]`));
    return;
  }
  if (expected !== null && typeof expected === 'object') {
    assert.ok(actual !== null && typeof actual === 'object' && !Array.isArray(actual), `${location}: expected an object`);
    const expectedKeys = Object.keys(expected as Record<string, unknown>).sort();
    const actualKeys = Object.keys(actual as Record<string, unknown>).sort();
    assert.deepEqual(actualKeys, expectedKeys, `${location}: output keys mismatch`);
    for (const key of expectedKeys) {
      assertReferenceValue(
        (actual as Record<string, unknown>)[key],
        (expected as Record<string, unknown>)[key],
        absolute,
        relative,
        `${location}.${key}`,
      );
    }
    return;
  }
  assert.equal(actual, expected, `${location}: output value mismatch`);
}

function hasExportModifier(node: ts.Node): boolean {
  return ts.canHaveModifiers(node) && (ts.getModifiers(node)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) ?? false);
}

function assertFormulaHasDirectExportBinding(record: PhysicsReferenceRecord, sourceText: string): FormulaUnit {
  const [, formulaOwner] = record.formulaId.split('#');
  assert.ok(formulaOwner && record.productionExport === formulaOwner,
    `${record.formulaId}: productionExport must be the same function owner encoded in the formulaId`);
  const formulaUnit = extractFormulaUnits(record.formulaId.split('#')[0], sourceText)
    .find((unit) => unit.formulaId === record.formulaId);
  assert.ok(formulaUnit, `${record.formulaId}: formula unit is not present in its production source`);
  assert.equal(formulaUnit.ownerPath, record.productionExport, `${record.formulaId}: selected AST occurrence is not directly owned by the production export`);

  const ast = ts.createSourceFile(record.formulaId.split('#')[0], sourceText, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const ownerContainsNode = ast.statements.some((statement) => {
    if (ts.isFunctionDeclaration(statement)
      && statement.name?.text === record.productionExport
      && hasExportModifier(statement)
      && statement.body) {
      return formulaUnit.nodeStart >= statement.body.getStart(ast) && formulaUnit.nodeEnd <= statement.body.getEnd();
    }
    if (!ts.isVariableStatement(statement) || !hasExportModifier(statement)) return false;
    return statement.declarationList.declarations.some((declaration) =>
      ts.isIdentifier(declaration.name)
      && declaration.name.text === record.productionExport
      && declaration.initializer !== undefined
      && (ts.isArrowFunction(declaration.initializer) || ts.isFunctionExpression(declaration.initializer))
      && formulaUnit.nodeStart >= declaration.initializer.getStart(ast)
      && formulaUnit.nodeEnd <= declaration.initializer.getEnd());
  });
  assert.ok(ownerContainsNode,
    `${record.formulaId}: exact formula AST occurrence must be inside the directly exported production function`);
  return formulaUnit;
}

const formulaProbeSymbol = 'solarpv.physics-reference-gate.exact-node-probe';

function findNodeAtRange(sourceFile: ts.SourceFile, start: number, end: number): ts.Node | undefined {
  let match: ts.Node | undefined;
  const visit = (node: ts.Node): void => {
    if (!ts.isSourceFile(node) && node.getStart(sourceFile) === start && node.getEnd() === end) {
      match = node;
      return;
    }
    if (!match) ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return match;
}

/** Explicit resource-boundary mutation, never a blanket allocation exemption.
 * Only a directly selected fixed ArrayBuffer byte-count literal is eligible.
 * The ordinary oversized numeric probe remains the default for all fixtures.
 */
export function mutateArrayBufferByteCapacity(sourceText: string, formula: FormulaUnit): {sourceText: string; endDelta: number; mutated: boolean} {
  const sourceFile = ts.createSourceFile(formula.sourceFile, sourceText, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const node = findNodeAtRange(sourceFile, formula.nodeStart, formula.nodeEnd);
  assert.ok(node && ts.isNumericLiteral(node), 'Capacity strategy requires the exact numeric literal');
  const parent = node.parent;
  assert.ok(ts.isNewExpression(parent) && ts.isIdentifier(parent.expression) && parent.expression.text === 'ArrayBuffer',
    'Capacity strategy requires new ArrayBuffer with a direct literal');
  assert.ok(parent.arguments?.length === 1 && parent.arguments[0] === node && !parent.typeArguments?.length,
    'Capacity strategy requires a fixed single-argument allocation, not resizable/options forms');
  const size = Number(node.text);
  assert.ok(Number.isSafeInteger(size) && size >= 1 && size <= 4096, 'Capacity strategy requires a positive bounded integer byte count');
  let shadowed = false;
  const isBufferName = (n: ts.Node): boolean => ts.isIdentifier(n) && n.text === 'ArrayBuffer';
  const isGlobalBuffer = (n: ts.Node): boolean => isBufferName(n)
    || (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'globalThis' && n.name.text === 'ArrayBuffer')
    || (ts.isElementAccessExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'globalThis'
      && ts.isStringLiteral(n.argumentExpression) && n.argumentExpression.text === 'ArrayBuffer');
  // Assignment patterns are expressions in the AST, not declarations. Inspect
  // only their targets, not property keys or unrelated initializer reads.
  const writesBuffer = (n: ts.Node): boolean => {
    if (isGlobalBuffer(n)) return true;
    if (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n)) return writesBuffer(n.expression);
    if (ts.isArrayLiteralExpression(n)) return n.elements.some(writesBuffer);
    if (ts.isObjectLiteralExpression(n)) return n.properties.some(property =>
      ts.isShorthandPropertyAssignment(property) ? writesBuffer(property.name)
        : ts.isPropertyAssignment(property) ? writesBuffer(property.initializer)
          : ts.isSpreadAssignment(property) && writesBuffer(property.expression));
    if (ts.isSpreadElement(n)) return writesBuffer(n.expression);
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken) return writesBuffer(n.left);
    return false;
  };
  const inspect = (n: ts.Node): void => {
    if ((ts.isVariableDeclaration(n) || ts.isParameter(n) || ts.isBindingElement(n) || ts.isFunctionDeclaration(n)
      || ts.isFunctionExpression(n) || ts.isClassDeclaration(n) || ts.isClassExpression(n) || ts.isImportClause(n)
      || ts.isImportSpecifier(n) || ts.isNamespaceImport(n) || ts.isImportEqualsDeclaration(n)) && n.name && isBufferName(n.name)) shadowed = true;
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment
      && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment && writesBuffer(n.left)) shadowed = true;
    if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n))
      && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken)
      && writesBuffer(n.operand)) shadowed = true;
    if ((ts.isForOfStatement(n) || ts.isForInStatement(n)) && writesBuffer(n.initializer)) shadowed = true;
    if (ts.isDeleteExpression(n) && isGlobalBuffer(n.expression)) shadowed = true;
    ts.forEachChild(n, inspect);
  };
  inspect(sourceFile);
  assert.ok(!shadowed, 'Capacity strategy rejects locally shadowed or explicitly rebound ArrayBuffer');
  const replacement = String(size - 1);
  return {sourceText: sourceText.slice(0, formula.nodeStart) + replacement + sourceText.slice(formula.nodeEnd),
    endDelta: replacement.length - (formula.nodeEnd - formula.nodeStart), mutated: true};
}

function mutateFormulaOperator(sourceText: string, formula: FormulaUnit, strategy?: ReferenceSensitivityStrategy): { sourceText: string; endDelta: number; mutated: boolean } {
  if (strategy === 'arraybuffer-byte-shortfall-v1') return mutateArrayBufferByteCapacity(sourceText, formula);
  const sourceFile = ts.createSourceFile(formula.sourceFile, sourceText, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const node = findNodeAtRange(sourceFile, formula.nodeStart, formula.nodeEnd);
  if (!node) throw new Error(`${formula.formulaId}: exact AST node could not be resolved for the sensitivity mutation`);
  let operatorStart: number | undefined;
  let operatorEnd: number | undefined;
  let replacement: string | undefined;

  if (ts.isBinaryExpression(node)) {
    const token = node.operatorToken;
    const map: Record<string, string> = {
      '+': '-', '-': '+', '*': '/', '/': '*', '%': '+', '**': '*',
      '<<': '>>', '>>': '<<', '>>>': '<<', '<': '>', '>': '<',
      '<=': '>=', '>=': '<=', '==': '!=', '!=': '==', '===': '!==', '!==': '===',
      '+=': '-=', '-=': '+=', '*=': '/=', '/=': '*=', '%=': '+=', '**=': '*=',
      '<<=': '>>=', '>>=': '<<=', '>>>=': '<<=', '&=': '|=', '|=': '&=', '^=': '&=',
      '&&=': '||=', '||=': '&&=', '??=': '||=',
    };
    const text = token.getText(sourceFile);
    replacement = map[text];
    if (replacement) {
      operatorStart = token.getStart(sourceFile);
      operatorEnd = token.getEnd();
    }
  } else if (ts.isPrefixUnaryExpression(node)) {
    const map: Partial<Record<ts.SyntaxKind, string>> = {
      [ts.SyntaxKind.PlusToken]: '-',
      [ts.SyntaxKind.MinusToken]: '+',
      [ts.SyntaxKind.PlusPlusToken]: '--',
      [ts.SyntaxKind.MinusMinusToken]: '++',
    };
    replacement = map[node.operator];
    if (replacement) {
      operatorStart = node.getStart(sourceFile);
      operatorEnd = operatorStart + (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken ? 2 : 1);
    }
  } else if (ts.isPostfixUnaryExpression(node)) {
    if (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken) {
      replacement = node.operator === ts.SyntaxKind.PlusPlusToken ? '--' : '++';
      operatorEnd = node.getEnd();
      operatorStart = operatorEnd - 2;
    }
  }

  if (!replacement || operatorStart === undefined || operatorEnd === undefined) {
    return { sourceText, endDelta: 0, mutated: false };
  }
  const mutatedSource = sourceText.slice(0, operatorStart) + replacement + sourceText.slice(operatorEnd);
  return { sourceText: mutatedSource, endDelta: replacement.length - (operatorEnd - operatorStart), mutated: true };
}

function perturbFormulaValue(value: unknown): unknown {
  if (typeof value === 'number') {
    const delta = Math.max(1, Math.abs(value) * 0.5);
    const increased = value + delta;
    return Number.isFinite(increased) && increased !== value ? increased : value - delta;
  }
  if (typeof value === 'bigint') {
    const magnitude = value < 0n ? -value : value;
    return value + (magnitude / 2n || 1n);
  }
  if (typeof value === 'boolean') return !value;
  if (typeof value === 'string') return `${value}__physics_probe__`;
  if (value === null || value === undefined) return '__physics_probe__';
  if (Array.isArray(value)) {
    if (value.length === 0) return ['__physics_probe__'];
    return [perturbFormulaValue(value[0]), ...value.slice(1)];
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return { __physics_probe__: true };
    const [firstKey, firstValue] = entries[0];
    return { ...(value as Record<string, unknown>), [firstKey]: perturbFormulaValue(firstValue) };
  }
  return '__physics_probe__';
}

/** Harness errors must never be credited as mutant application rejection. */
class ReferenceExecutionError extends Error {}

/** Drain only an AST-declared synchronous generator. Progress yields are not
 * scientific outputs. This is a next-call budget, not preemption of a next()
 * that never returns (ordinary fixture execution has the same limitation).
 */
export function drainReferenceGenerator(value: unknown): unknown {
  if (value === null || typeof value !== 'object' ||
      typeof (value as Iterator<unknown>).next !== 'function' ||
      typeof (value as Iterable<unknown>)[Symbol.iterator] !== 'function' ||
      (value as Iterable<unknown>)[Symbol.iterator]() !== value) {
    throw new ReferenceExecutionError('Declared synchronous generator did not return a synchronous iterator');
  }
  const iterator=value as Iterator<unknown>;
  for(let step=0;step<100000;step++) {
    const result=iterator.next();
    if(result.done)return result.value;
  }
  try {iterator.return?.();} catch { /* Preserve the original budget failure. */ }
  throw new ReferenceExecutionError('Reference generator exceeded 100000 next calls');
}

async function invokeInstrumentedProduction(
  modulePath: string,
  sourceFile: string,
  sourceText: string,
  formula: FormulaUnit,
  record: PhysicsReferenceRecord,
  inputs: unknown[],
  mutateFormula: boolean,
  numericProperty?: string,
  allowExpectedError = false,
  sensitivityStrategy?: ReferenceSensitivityStrategy,
): Promise<{ output: unknown; thrown?: {name: string; message: string}; visits: number; numericProperties: string[] }> {
  const mutation = mutateFormula && numericProperty === undefined
    ? mutateFormulaOperator(sourceText, formula, sensitivityStrategy)
    : { sourceText, endDelta: 0, mutated: false };
  const targetEnd = formula.nodeEnd + mutation.endDelta;
  const instrumentSourceFile = ts.createSourceFile(sourceFile, mutation.sourceText, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const instrumentNode = findNodeAtRange(instrumentSourceFile, formula.nodeStart, targetEnd);
  assert.ok(instrumentNode, `${record.formulaId}: exact AST node could not be resolved in the probe module`);
  const expressionText = mutation.sourceText.slice(instrumentNode.getStart(instrumentSourceFile), instrumentNode.getEnd());
  assert.ok(expressionText.length > 0, `${record.formulaId}: AST node source range is empty`);
  const hookCall = `Reflect.get(globalThis, Symbol.for(${JSON.stringify(formulaProbeSymbol)}))(${JSON.stringify(record.formulaId)}, (${expressionText}))`;
  const instrumentedSource = mutation.sourceText.slice(0, instrumentNode.getStart(instrumentSourceFile)) + hookCall + mutation.sourceText.slice(instrumentNode.getEnd());
  const perturbResult = mutateFormula && !mutation.mutated;
  const extension = path.extname(modulePath) || '.ts';
  const temporaryModule = path.join(
    path.dirname(modulePath),
    `${path.basename(modulePath, extension)}.physics-reference-${randomUUID()}${extension}`,
  );
  const visits: unknown[] = [];
  const numericProperties = new Set<string>();
  const probe = (id: string, value: unknown): unknown => {
    if (id !== record.formulaId) return value;
    visits.push(value);
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      for (const [key, field] of Object.entries(value)) {
        if (typeof field === 'number' && Number.isFinite(field)) numericProperties.add(key);
      }
      if (perturbResult && numericProperty !== undefined) {
        const object = value as Record<string, unknown>;
        const field = object[numericProperty];
        assert.ok(typeof field === 'number' && Number.isFinite(field),
          `${record.formulaId}: sensitivity property ${numericProperty} must remain finite and numeric`);
        // Change only one numeric field per fresh production invocation.
        return { ...object, [numericProperty]: perturbFormulaValue(field) };
      }
    }
    return perturbResult ? perturbFormulaValue(value) : value;
  };
  const symbol = Symbol.for(formulaProbeSymbol);
  const previousProbe = Reflect.get(globalThis, symbol) as unknown;

  fs.writeFileSync(temporaryModule, instrumentedSource, 'utf8');
  Reflect.set(globalThis, symbol, probe);
  try {
    const productionModule = await import(pathToFileURL(temporaryModule).href) as Record<string, unknown>;
    const productionFunction = productionModule[record.productionExport];
    assert.equal(typeof productionFunction, 'function', `${sourceFile}: exported production function ${record.productionExport} was not found`);
    let output: unknown;
    let thrown: {name: string; message: string} | undefined;
    try {
      const declaration=instrumentSourceFile.statements.find(statement=>
        ts.isFunctionDeclaration(statement)&&statement.name?.text===record.productionExport);
      if(declaration&&ts.isFunctionDeclaration(declaration)&&declaration.asteriskToken&&
          declaration.modifiers?.some(modifier=>modifier.kind===ts.SyntaxKind.AsyncKeyword)) {
        throw new ReferenceExecutionError('Async generator reference execution is not supported');
      }
      output = await (productionFunction as (...args: unknown[]) => unknown)(...inputs);
      if(declaration&&ts.isFunctionDeclaration(declaration)&&declaration.asteriskToken)output=drainReferenceGenerator(output);
    } catch (error) {
      // Explicit baseline error contracts require exact-node execution. Imports,
      // missing exports and internal probe-budget failures remain failures.
      // Ordinary value fixtures retain mutant-only rejection capture.
      if ((!mutateFormula && !allowExpectedError) || visits.length === 0 || !(error instanceof Error) || error instanceof ReferenceExecutionError) throw error;
      if (allowExpectedError) {
        const prototype = Object.getPrototypeOf(error);
        const name = prototype === RangeError.prototype ? 'RangeError'
          : prototype === TypeError.prototype ? 'TypeError'
          : prototype === Error.prototype ? 'Error' : undefined;
        if (name === undefined) throw error;
        thrown = {name, message: error.message};
      } else output = { __physicsMutantRuntimeRejection: { name: error.name, message: error.message } };
    }
    return { output, thrown, visits: visits.length, numericProperties: [...numericProperties] };
  } finally {
    if (previousProbe === undefined) Reflect.deleteProperty(globalThis, symbol);
    else Reflect.set(globalThis, symbol, previousProbe);
    fs.rmSync(temporaryModule, { force: true });
  }
}

export async function executeReferenceFixture(record: PhysicsReferenceRecord, repoRoot = process.cwd()): Promise<void> {
  const fixturePath = path.resolve(repoRoot, record.fixtureFile);
  assert.ok(!path.isAbsolute(record.fixtureFile) && !record.fixtureFile.split(/[\\/]/).includes('..') && fs.existsSync(fixturePath), `${record.formulaId}: missing/unsafe fixture ${record.fixtureFile}`);
  const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8')) as PhysicsReferenceFixture;
  assert.equal(fixture.schemaVersion, 1, `${record.fixtureFile}: schemaVersion must be 1`);
  assert.equal(fixture.formulaId, record.formulaId, `${record.fixtureFile}: formulaId mismatch`);
  assert.equal(fixture.independentOfImplementation, true, `${record.fixtureFile}: reference outputs must be declared independent of this implementation`);
  assert.equal(fixture.productionExport, record.productionExport, `${record.fixtureFile}: production export mismatch`);
  assert.ok(Array.isArray(fixture.inputs), `${record.fixtureFile}: positional production-function inputs are required`);
  const expectsError = Object.hasOwn(fixture, 'expectedError');
  assert.notEqual(Object.hasOwn(fixture, 'expected'), expectsError, `${record.fixtureFile}: exactly one of expected or expectedError is required`);
  if (expectsError) {
    const error = fixture.expectedError;
    assert.ok(error !== null && typeof error === 'object' && !Array.isArray(error), 'expectedError must be an exact name/message object');
    assert.deepEqual(Object.keys(error).sort(), ['message', 'name'], 'expectedError must contain only name and message');
    assert.ok(['Error', 'RangeError', 'TypeError'].includes(error.name), 'Unsupported expected error type');
    assert.ok(typeof error.message === 'string' && error.message.length > 0, 'Expected error message must be nonempty');
    assert.ok(typeof fixture.independentErrorJustification === 'string' && fixture.independentErrorJustification.trim().length > 0, 'Independent error justification is required');
    assert.equal(fixture.expectedEncoding, undefined, 'Error fixtures cannot use value encodings');
    assert.deepEqual(fixture.tolerances, {absolute: 0, relative: 0}, 'Error contracts require exact zero tolerances');
  }
  assert.ok(typeof fixture.independentCalculation === 'string' && fixture.independentCalculation.trim().length > 0,
    `${record.fixtureFile}: reproducible independent calculation steps are required`);
  const absolute = fixture.tolerances?.absolute;
  const relative = fixture.tolerances?.relative;
  assert.ok(typeof absolute === 'number' && Number.isFinite(absolute) && absolute >= 0, `${record.fixtureFile}: non-negative absolute tolerance is required`);
  assert.ok(typeof relative === 'number' && Number.isFinite(relative) && relative >= 0, `${record.fixtureFile}: non-negative relative tolerance is required`);
  assert.equal(fixture.referenceSource?.title, record.referenceTitle, `${record.fixtureFile}: reference title mismatch`);
  assert.equal(fixture.referenceSource?.url, record.referenceUrl, `${record.fixtureFile}: reference URL mismatch`);
  assert.equal(fixture.referenceSource?.version, record.referenceVersion, `${record.fixtureFile}: reference version mismatch`);
  assert.equal(fixture.referenceSource?.locator, record.referenceLocator, `${record.fixtureFile}: reference locator mismatch`);

  const [sourceFile] = record.formulaId.split('#');
  assert.ok(!path.isAbsolute(sourceFile) && !sourceFile.split(/[\\/]/).includes('..'), `${record.formulaId}: unsafe production module path`);
  const modulePath = path.resolve(repoRoot, sourceFile);
  assert.ok(fs.existsSync(modulePath), `${record.formulaId}: production module is missing`);
  const sourceText = fs.readFileSync(modulePath, 'utf8');
  const formula = assertFormulaHasDirectExportBinding(record, sourceText);
  assert.ok(fixture.sensitivityStrategy === undefined || fixture.sensitivityStrategy === 'arraybuffer-byte-shortfall-v1', 'Unknown sensitivity strategy');
  if (fixture.sensitivityStrategy !== undefined) {
    assert.ok(!expectsError, 'Capacity strategy requires an independently checked successful baseline');
    assert.ok(typeof fixture.independentSensitivityJustification === 'string' && fixture.independentSensitivityJustification.trim().length > 0,
      'Independent sensitivity justification is required');
    mutateArrayBufferByteCapacity(sourceText, formula); // Validate AST eligibility before any invocation.
  } else assert.equal(fixture.independentSensitivityJustification, undefined, 'Sensitivity justification requires an explicit strategy');


  assert.ok(fixture.inputsEncoding===undefined||fixture.inputsEncoding==='js-exact-values-v1','Unknown inputs encoding');
  assert.ok(fixture.expectedEncoding===undefined||fixture.expectedEncoding==='js-undefined-v1'||fixture.expectedEncoding==='js-exact-values-v1','Unknown expected encoding');
  // Decode before invocation, and never share mutable view storage between probes.
  const inputs = (): unknown[] => fixture.inputsEncoding==='js-exact-values-v1'
    ? decodeExactReferenceValue(fixture.inputs,'inputs') as unknown[] : fixture.inputs!;
  const expected = fixture.expectedEncoding==='js-exact-values-v1'
    ? decodeExactReferenceValue(fixture.expected,'expected')
    : fixture.expectedEncoding==='js-undefined-v1'?decodeReferenceExpected(fixture.expected):fixture.expected;
  const baseline = await invokeInstrumentedProduction(modulePath, sourceFile, sourceText, formula, record, inputs(), false, undefined, expectsError, fixture.sensitivityStrategy);
  assert.ok(baseline.visits > 0, `${record.formulaId}: fixture inputs did not execute the exact formula AST node`);
  if (expectsError) assert.deepEqual(baseline.thrown, fixture.expectedError, 'Expected exact baseline error type/message');
  else assertReferenceValue(baseline.output, expected, absolute, relative);

  // Object helper results may start with reporting-only fields. Probe each
  // finite numeric property separately; never credit a metadata-only change.
  const objectProperties = baseline.numericProperties;
  const targets: (string | undefined)[] = objectProperties.length > 0 ? objectProperties : [undefined];
  let sensitive = false;
  for (const property of targets) {
    const sensitivityProbe = await invokeInstrumentedProduction(
      modulePath, sourceFile, sourceText, formula, record, inputs(), true, property, expectsError, fixture.sensitivityStrategy,
    );
    assert.ok(sensitivityProbe.visits > 0,
      `${record.formulaId}: exact formula AST node was not reached by the output-sensitivity probe`);
    if (expectsError
      ? !isDeepStrictEqual({output:sensitivityProbe.output,thrown:sensitivityProbe.thrown},{output:baseline.output,thrown:baseline.thrown})
      : !isDeepStrictEqual(sensitivityProbe.output, baseline.output)) {
      sensitive = true;
      console.log(`Sensitivity witness: ${record.formulaId} (${property ?? 'expression result'}${fixture.sensitivityStrategy ? '; ' + fixture.sensitivityStrategy : ''})`);
    }
  }
  assert.ok(sensitive,
    `${record.formulaId}: perturbing the exact formula AST result did not change the production output; ` +
    `tested ${objectProperties.length > 0 ? `numeric properties: ${objectProperties.join(', ')}` : 'expression result'}; ` +
    'choose an input that exercises an output-sensitive path');
  console.log(`Independent fixture executed and sensitivity-checked at ${sourceFile}#${record.productionExport}: ${record.formulaId}`);
}

function collectChangedFormulaUnits(baseRef: string): FormulaUnit[] {
  // These directories implement provider, provenance, fixture and catalog plumbing,
  // not physical equations. New or changed calculation modules remain fail-closed.
  const excluded = [
    'src/engine/dataGateway/',
    'src/engine/provenance/',
    'src/engine/core/benchmarks/',
    'src/engine/types/',
  ];
  const changedPaths = git(['diff', '--name-only', '--diff-filter=ACMR', baseRef, '--', 'src/engine'])
    .split('\n')
    .filter((item) => item.endsWith('.ts') || item.endsWith('.tsx'))
    .filter((item) => !excluded.some((prefix) => item.startsWith(prefix)))
    .filter((item) => !/\.(?:test|spec)\.[tj]sx?$/.test(item));

  const changed: FormulaUnit[] = [];
  for (const sourceFile of changedPaths) {
    const before = getBeforeSource(baseRef, sourceFile);
    const after = fs.readFileSync(sourceFile, 'utf8');
    changed.push(...changedFormulaUnits(sourceFile, before, after));
  }
  return changed;
}

async function main(): Promise<void> {
  const requestedBase = process.env.PHYSICS_DIFF_BASE;
  const baseRef = requestedBase && !/^0+$/.test(requestedBase) ? requestedBase : requestedBase ? 'origin/main' : 'HEAD';
  const manifest = readEvidenceManifest();
  const changed = collectChangedFormulaUnits(baseRef);
  const requiredIds = changed.map((unit) => unit.formulaId);
  const allManifestIds = manifest.map((record) => record.formulaId);
  const errors = validateEvidenceRecords([...new Set([...requiredIds, ...allManifestIds])], manifest);
  for (const record of manifest) {
    const [sourceFile] = record.formulaId.split('#');
    if (!safeRepoPath(sourceFile)) {
      errors.push(`${record.formulaId}: formula source file is missing or unsafe`);
      continue;
    }
    const currentIds = new Set(extractFormulaUnits(sourceFile, fs.readFileSync(sourceFile, 'utf8')).map((unit) => unit.formulaId));
    if (!currentIds.has(record.formulaId)) errors.push(`${record.formulaId}: fixture is stale; update it for the current expression or remove it`);
  }
  if (errors.length > 0) {
    console.error('Independent physics reference gate FAILED: every changed/new formula expression needs an independently sourced fixture and executable assertion.');
    const visibleErrors = errors.slice(0, 30);
    for (const error of visibleErrors) console.error(`- ${error}`);
    if (errors.length > visibleErrors.length) console.error(`... ${errors.length - visibleErrors.length} additional gate violation(s) omitted`);
    console.error('Do not substitute checked-in targets, labels, copied implementation outputs, or analytic self-comparisons for independent reference data.');
    process.exitCode = 1;
    return;
  }

  for (const record of manifest) await executeReferenceFixture(record);
  if (changed.length === 0) {
    console.log(`Independent physics reference gate passed: no formula-expression changes in the selected engine diff (base ${baseRef}).`);
  } else {
    console.log(`Independent physics reference gate passed: ${changed.length} changed formula expression(s) each have an executed independent fixture.`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  main().catch((error: unknown) => {
    console.error('Independent physics reference gate FAILED while executing a fixture.');
    console.error(error);
    process.exitCode = 1;
  });
}
