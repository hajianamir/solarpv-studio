"""Independent Decimal project-ledger oracle, standard library only.
No production source imports/execution or copied numerical outputs. Explicit
synthetic business policies: pre-tax/unlevered end-year cash flows; separate
purchases and sales; geometric degradation/escalation; 70% battery replacement,
60% inverter replacement escalated at 5%; linear remaining-life salvage.
These are declared software scenarios, not verified prices, tariff rules, tax,
debt, equipment life or project applicability. No bankability claim.
"""
from decimal import Decimal as D, getcontext
from pathlib import Path
import json
import sys
getcontext().prec = 60
TARGET = Path('scripts/fixtures/project-cashflow-ledger.json')


def build():
    cases = []
    for mode in ['powerplant', 'ongrid', 'offgrid']:
        for years in [5, 13]:
            for salvage in [False, True]:
                for fixed_growth in [False, True]:
                    p = dict(moduleUsdPerWp=.2, inverterUsdPerKw=50, batteryUsdPerKwh=100,
                        structureUsdPerWp=.03, cablingBopUsdPerWp=.02, substationUsdPerMva=30000,
                        epcLaborUsdPerKw=20, gridTariffTomanPerKwh=7, usdToTomanRate=3 if years == 5 else 1000,
                        annualOpexPctOfCapex=2, discountRatePct=10, tariffEscalationPct=4,
                        includeDieselGenSet=True, dieselGenSetCapexUsd=1000, dieselAnnualFuelLiters=23,
                        dieselFuelPriceTomanPerLiter=11, dieselAnnualServiceOpexUsd=12,
                        hvConnectionUsdPerKva=10, plantPowerFactor=.8, contingencyCapexPct=5,
                        ppaTariffTomanPerKwh=9, offgridAvoidedCostTomanPerKwh=13,
                        landLeaseUsdPerKwpYear=2, gridOperatorFeeUsdPerKwpYear=1,
                        annualDegradationRate=.01, inverterReplacementYear=3, inverterReplacementCostRatio=.6,
                        batteryLifespanYears=4, opexEscalationPct=6, selfConsumptionRatioPct=40,
                        gridExportTariffTomanPerKwh=3, offgridServedLoadKwhAnnual=9000,
                        substationTransformerMva=.02, escalateFixedChargesWithOpex=fixed_growth,
                        includeResidualSalvageValue=salvage, inverterLifespanYears=4, annualGridImportKwh=123)
                    fx = D(p['usdToTomanRate'])
                    # 10kWp PV, 8kW inverter, 20kWh battery; P/PF=10kVA.
                    parts = dict(pvModules=D(2000), inverters=D(400), batteries=D(0 if mode == 'powerplant' else 2000),
                        structures=D(300), cablesAndProtection=D(200), engineeringAndInstallation=D(160),
                        dieselGenSet=D(1000), substationMv=D(600 if mode == 'powerplant' else 0),
                        gridInterconnection=D(240 if mode == 'powerplant' else 0), hvConnection=D(100 if mode == 'powerplant' else 0))
                    parts['contingency'] = sum(parts.values()) / 20
                    capex = sum(parts.values()) * fx
                    energy = D(10000)
                    cumulative = -capex
                    npv = -capex
                    rows = []
                    battery_events = [year for year in range(4, years, 4)] if mode != 'powerplant' else []
                    inv_cost = D(240) * fx * D('1.05')**2
                    bat_costs = {year: D(1400) * fx * D('1.05')**(year-1) for year in battery_events}
                    terminal = D(0)
                    if salvage:
                        if battery_events:
                            last = max(battery_events)
                            terminal += bat_costs[last] * max(D(0), (D(4) - (years-last))/4)
                        terminal += inv_cost * max(D(0), (D(4) - (years-3))/4)
                    for year in range(1, years+1):
                        generation = energy * D('.99')**(year-1)
                        tariff_growth = D('1.04')**(year-1)
                        opex_growth = D('1.06')**(year-1)
                        if mode == 'powerplant':
                            revenue = generation * 9 * tariff_growth
                        elif mode == 'ongrid':
                            revenue = generation * (D('.4')*7 + D('.6')*3) * tariff_growth
                        else:
                            revenue = min(generation, D(9000)) * 13 * tariff_growth
                        fixed_usd = D(12) + (D(30) if mode == 'powerplant' else 0)
                        opex = capex / 50 * opex_growth + D(123)*7*tariff_growth + fixed_usd*fx*(opex_growth if fixed_growth else 1)
                        fuel = D(23)*11*opex_growth
                        battery = bat_costs.get(year, D(0))
                        inverter = inv_cost if year == 3 else D(0)
                        credit = terminal if year == years else D(0)
                        net = revenue + credit - opex - fuel - battery - inverter
                        discounted = net / D('1.1')**year
                        cumulative += net
                        npv += discounted
                        rows.append(dict(year=year, generationKwh=float(generation), revenueToman=float(revenue),
                            opexToman=float(opex), fuelCostToman=float(fuel), batteryReplacementToman=float(battery),
                            inverterReplacementToman=float(inverter), salvageCreditToman=float(credit),
                            netCashFlowToman=float(net), cumulativeCashFlowToman=float(cumulative), discountedCashFlowToman=float(discounted)))
                    cases.append(dict(name=f'{mode}-{years}-salvage{salvage}-fixedGrowth{fixed_growth}',
                        args=[10, 20, 8, 10000, p, years, mode],
                        expected=dict(capexToman=float(capex), capexPartsUsd={k:float(v) for k,v in parts.items()},
                            rows=rows, npvToman=float(npv), npvUsd=float(npv/fx))))
    return dict(schemaVersion='independent-project-ledger-v1', physicalValidation=False, financialAdoptionEligible=False,
        calculation=__doc__, publicationRoundingAbsoluteBudget=.50001, cases=cases)


text = json.dumps(build(), indent=2, allow_nan=False) + '\n'
if '--check' in sys.argv:
    if TARGET.read_text() != text:
        raise SystemExit('Project ledger fixture differs from independent Decimal regeneration')
else:
    TARGET.write_text(text)
print('PASS independent Decimal project ledger: 24 mode/horizon/salvage/fixed-charge scenarios')
