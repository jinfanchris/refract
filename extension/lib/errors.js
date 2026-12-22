// fatal 表示重试没有意义，例如密钥错误；整个任务会停下来提示用户。
export class LlmError extends Error {
  constructor(message, { code = 'error', fatal = false, retryAfter = 0, retryable = false } = {}) {
    super(message);
    Object.assign(this, { code, fatal, retryAfter, retryable });
  }
}
