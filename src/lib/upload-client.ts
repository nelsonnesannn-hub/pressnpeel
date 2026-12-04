// Design-file staging — CLIENT ONLY.
// Uploads files to /api/upload in batches of 8 (the server's per-call
// limit) and marks each staged token "pending" in sessionStorage, so the
// checkout page can map tokens to cart lines once the item is added.
// Callers re-key the tokens to the cart line id after addItem().

/** Stage files and return their tokens, in the order given. */
export async function stageFiles(files: File[]): Promise<string[]> {
  const tokens: string[] = [];
  for (let i = 0; i < files.length; i += 8) {
    const fd = new FormData();
    for (const f of files.slice(i, i + 8)) fd.append("files", f);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      files?: Record<string, { name: string; mimeType: string; size: number }>;
    };
    if (!res.ok || data.ok !== true || !data.files) {
      throw new Error(data.error || "Upload failed.");
    }
    const batch = Object.keys(data.files);
    if (batch.length === 0) throw new Error("Upload failed.");
    for (const token of batch) {
      window.sessionStorage.setItem(`pnp:upload:${token}`, "pending");
    }
    tokens.push(...batch);
  }
  return tokens;
}

/** Stage files and return token + metadata pairs, in the order given. */
export async function stageFilesWithMeta(
  files: File[]
): Promise<{ token: string; name: string; mimeType: string; size: number }[]> {
  const out: { token: string; name: string; mimeType: string; size: number }[] = [];
  for (let i = 0; i < files.length; i += 8) {
    const fd = new FormData();
    for (const f of files.slice(i, i + 8)) fd.append("files", f);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      files?: Record<string, { name: string; mimeType: string; size: number }>;
    };
    if (!res.ok || data.ok !== true || !data.files) {
      throw new Error(data.error || "Upload failed.");
    }
    const batch = Object.entries(data.files);
    if (batch.length === 0) throw new Error("Upload failed.");
    for (const [token, meta] of batch) {
      window.sessionStorage.setItem(`pnp:upload:${token}`, "pending");
      out.push({ token, ...meta });
    }
  }
  return out;
}
