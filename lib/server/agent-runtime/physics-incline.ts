import { execFile } from 'node:child_process';
import { installDefaultPhysicsCurves } from '@openmaic/generation';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export type InclineInput = {
  angle_deg: number;
  friction: number;
  mass_kg: number;
  initial_speed: number;
  distance_m: number;
  gravity: number;
};

type InclineEvidence = {
  model_version: 'incline.sliding.v1';
  evidence_id: string;
  model: InclineInput;
  result: {
    status: 'stopped' | 'reached';
    acceleration: number;
    normal_force: number;
    friction_force: number;
    distance: number;
    elapsed: number;
    final_speed: number;
  };
  verification: {
    passed: true;
    gravity_work: number;
    friction_work: number;
    kinetic_change: number;
    energy_residual: number;
    motion_residual: number;
    force_residual: number;
  };
};

export function physicsPilotEnabled(): boolean {
  return process.env.OPENMAIC_PHYSICS_PILOT === '1';
}

export async function createVerifiedIncline(input: InclineInput, signal?: AbortSignal) {
  const root = path.join(process.cwd(), 'physics-pilot');
  const executable = path.join(
    root,
    '.venv',
    process.platform === 'win32' ? 'Scripts' : 'bin',
    process.platform === 'win32' ? 'python.exe' : 'python',
  );

  const stdout = await new Promise<string>((resolve, reject) => {
    const child = execFile(
      executable,
      ['-E', '-X', 'utf8', path.join(root, 'engine.py')],
      {
        cwd: root,
        timeout: 8000,
        maxBuffer: 16000,
        signal,
        windowsHide: true,
        env: {
          ...Object.fromEntries(
            Object.entries(process.env).filter(([key]) =>
              ['PATH', 'SYSTEMROOT', 'WINDIR', 'TEMP', 'TMP', 'LANG'].includes(key.toUpperCase()),
            ),
          ),
          NODE_ENV: process.env.NODE_ENV,
        },
      },
      (error, output) => {
        if (error) {
          reject(new Error('斜面求解或验算未通过，请核对输入及本地物理环境。'));
        } else {
          resolve(output);
        }
      },
    );
    // execFile reports child failures through its callback, including early exit.
    child.stdin?.on('error', () => undefined);
    child.stdin?.end(JSON.stringify(input), 'utf8');
  });

  const evidence = JSON.parse(stdout) as InclineEvidence;
  const fields: (keyof InclineInput)[] = [
    'angle_deg',
    'friction',
    'mass_kg',
    'initial_speed',
    'distance_m',
    'gravity',
  ];
  if (
    evidence.model_version !== 'incline.sliding.v1' ||
    evidence.verification?.passed !== true ||
    !/^[a-f0-9]{64}$/.test(evidence.evidence_id) ||
    !fields.every((field) => input[field] === evidence.model?.[field])
  ) {
    throw new Error('缺少与输入模型一致的验算记录。');
  }
  const template = await readFile(path.join(root, 'experiment.html'), 'utf8');
  if (template.split('__PHYSICS_EVIDENCE__').length !== 2) {
    throw new Error('斜面实验模板缺少独立的数据插槽。');
  }
  const json = JSON.stringify(evidence).replaceAll('<', '\\u003c');
  return {
    html: installDefaultPhysicsCurves(template.replace('__PHYSICS_EVIDENCE__', () => json)),
    evidence,
  };
}
