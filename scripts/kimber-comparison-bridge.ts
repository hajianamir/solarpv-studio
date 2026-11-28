import {readFileSync} from 'node:fs';
import {calculateKimberSeries} from '../src/engine/reference/kimberSeries';
import type {KimberRequest} from '../src/referenceModels/kimberInput';
const cases:KimberRequest[]=JSON.parse(readFileSync(0,'utf8'));
console.log(JSON.stringify(cases.map(c=>calculateKimberSeries(c))));
