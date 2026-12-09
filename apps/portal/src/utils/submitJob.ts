// apps/portal/src/utils/submitJob.ts

export async function submitJob(
  file: File,
  options: { paperSize: string; colorMode: string; copies: number; duplex: boolean }
) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  if (!apiUrl) throw new Error("API URL not configured");

  // 1. Calculate Price
  const priceRes = await fetch(`${apiUrl}/api/jobs/price`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options)
  });
  if (!priceRes.ok) throw new Error("Price calculation failed");
  const { price } = await priceRes.json();

  // 2. Upload File
  const formData = new FormData();
  formData.append('file', file);
  const uploadRes = await fetch(`${apiUrl}/api/upload`, { method: 'POST', body: formData });
  if (!uploadRes.ok) throw new Error("File upload failed");
  const uploadData = await uploadRes.json();

  // 3. Confirm Job
  const confirmRes = await fetch(`${apiUrl}/api/jobs/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jobId: uploadData.jobId,
      ...options,
      price
    })
  });
  if (!confirmRes.ok) throw new Error("Job confirmation failed");
  const confirmData = await confirmRes.json();

  // 4. Return the full job data for the success screen
  return {
    jobId: confirmData.jobId,
    price: price,
    fileUrl: uploadData.fileUrl
  };
}