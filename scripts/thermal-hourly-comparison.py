"""Offline matched-weather component experiment; no project/finance adoption.
Acquire the three EPW files listed in phase3-research-sources.json into their
recorded ignored cache paths first. This script never fetches or changes evidence.
Run with the pinned services/pvlib_study/requirements.txt environment.
"""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path
import numpy as np
import pandas as pd
import pvlib

ROOT = Path(__file__).resolve().parents[1]
WEATHER = ['USA_AZ_Phoenix-Sky.Harbor.Intl.AP.722780_TMY3.epw',
           'USA_NJ_Newark.Intl.AP.725020_TMY3.epw', 'NLD_Amsterdam062400_IWEC.epw']


def acquire_weather():
    """Explicit acquisition from existing immutable records; never update hashes."""
    manifest = json.loads((ROOT / 'docs/audit/dual-independent-audit-review/phase3-research-sources.json').read_text())
    for filename in WEATHER:
        record, = [r for r in manifest['sources'] if r['path'].endswith('/' + filename)]
        data = subprocess.run(['gh', 'api', '-H', 'Accept: application/vnd.github.raw+json',
            f"repos/{record['repository']}/contents/{record['path']}?ref={record['commit']}"],
            check=True, capture_output=True, timeout=120).stdout
        if len(data) != record['bytes'] or hashlib.sha256(data).hexdigest() != record['sha256']:
            raise ValueError('Acquired weather identity mismatch: ' + filename)
        path = ROOT / record['cachePath']
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)


def experiment():
    if pvlib.__version__ != '0.13.1':
        raise RuntimeError('Pinned pvlib 0.13.1 required')
    manifest = json.loads((ROOT / 'docs/audit/dual-independent-audit-review/phase3-research-sources.json').read_text())
    cases = []
    for filename in WEATHER:
        record, = [r for r in manifest['sources'] if r['path'].endswith('/' + filename)]
        path = ROOT / record['cachePath']
        if hashlib.sha256(path.read_bytes()).hexdigest() != record['sha256']:
            raise ValueError('Weather hash mismatch: ' + filename)
        data, meta = pvlib.iotools.read_epw(path, coerce_year=2001)
        # read_epw yields beginning-of-interval labels. The measured interval is
        # one hour, so use its midpoint, fixed EPW offset (never DST inference).
        data.index += pd.Timedelta(minutes=30)
        columns = ['ghi', 'dni', 'dhi', 'temp_air', 'wind_speed']
        values = data[columns].to_numpy()
        if len(data) != 8760 or not data.index.is_unique or not np.isfinite(values).all():
            raise ValueError('Complete finite unique 8760-hour weather required')
        if not (np.diff(data.index.asi8) == 3600 * 10**9).all():
            raise ValueError('Non-hourly weather')
        if (data[['ghi', 'dni', 'dhi', 'wind_speed']] < 0).any().any():
            raise ValueError('Negative irradiance or wind')
        location = pvlib.location.Location(meta['latitude'], meta['longitude'], tz=float(meta['TZ']), altitude=meta['altitude'])
        solar = location.get_solarposition(data.index)
        poa = pvlib.irradiance.get_total_irradiance(abs(meta['latitude']), 180 if meta['latitude'] >= 0 else 0,
            solar.apparent_zenith, solar.azimuth, data.dni, data.ghi, data.dhi, model='isotropic', albedo=.2).poa_global
        if not np.isfinite(poa).all() or (poa < 0).any() or poa.sum() <= 0:
            raise ValueError('Invalid common POA')
        # SAPM coefficients describe only this declared open-rack glass/polymer
        # model. Do NOT claim they represent shed or concrete-roof installations.
        sapm = pvlib.temperature.sapm_cell(poa, data.temp_air, data.wind_speed,
            **pvlib.temperature.TEMPERATURE_MODEL_PARAMETERS['sapm']['open_rack_glass_polymer'])
        gamma = -.003
        sapm_dc = pvlib.pvsystem.pvwatts_dc(poa, sapm, 1, gamma)
        unheated_dc = float(poa.sum() / 1000)
        sapm_loss = float(100 * (1 - sapm_dc.sum() / unheated_dc))
        variants = []
        for environment, offset in [('ground_mount', 0), ('industrial_shed', 14), ('rooftop_flat_concrete', 6.5)]:
            # Independent NOCT expression, NOT a fitted or field-verified model.
            cell = data.temp_air + offset + (45 - 20) * poa / 800
            dc = pvlib.pvsystem.pvwatts_dc(poa, cell, 1, gamma)
            variants.append(dict(environment=environment,
                expectedNoctHourlyWeightedLossPct=float(100 * (1 - dc.sum() / unheated_dc))))
        cases.append(dict(weather=filename, source=record,
            hours=8760, timeBasis='fixed-offset hourly interval midpoint; year coerced to 2001',
            geometry=dict(tiltDeg=abs(meta['latitude']), azimuthNorthDeg=180 if meta['latitude'] >= 0 else 0),
            ambientMeanC=float(data.temp_air.mean()), ambientMaxC=float(data.temp_air.max()),
            poaKwhM2=unheated_dc, sapmOpenRackLossPct=sapm_loss,
            poaWm2=poa.tolist(), tempAirC=data.temp_air.tolist(), variants=variants))
    return dict(schemaVersion='matched-hourly-thermal-experiment-v1', pvlibVersion=pvlib.__version__,
        physicalValidation=False, financialAdoptionEligible=False,
        qualification='Matched weather/model sensitivity only. Weather is a typical-year dataset, not a measured module-temperature validation. No calibration, no clipping/inverter/storage/export model, no automatic production adoption. Mounting offsets remain unvalidated.',
        cases=cases)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', required=True)
    parser.add_argument('--acquire', action='store_true', help='Explicitly fetch and verify the three pinned weather artifacts')
    args = parser.parse_args()
    if args.acquire:
        acquire_weather()
    path = Path(args.output)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(experiment(), allow_nan=False, indent=2) + '\n')
