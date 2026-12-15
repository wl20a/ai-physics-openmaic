export async function register(): Promise<void> {
  // Keep database drivers and native OCR dependencies out of the Edge bundle.
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { register: registerNode } = await import('@/lib/server/instrumentation-node');
    await registerNode();
  }
}
