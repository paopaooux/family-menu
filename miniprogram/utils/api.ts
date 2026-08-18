interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: { code: string; message: string };
}

export async function callApi<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  try {
    const response = await wx.cloud.callFunction({ name: 'api', data: { action, ...payload } });
    const envelope = response.result as ApiEnvelope<T>;
    if (!envelope || !envelope.ok) {
      throw new Error(envelope?.error?.message || '请求失败，请稍后重试');
    }
    return envelope.data as T;
  } catch (error) {
    const message = error instanceof Error ? error.message : '网络异常，请稍后重试';
    throw new Error(message);
  }
}

export function showError(error: unknown): void {
  wx.showToast({
    title: error instanceof Error ? error.message : '操作失败',
    icon: 'none',
    duration: 2500
  });
}
