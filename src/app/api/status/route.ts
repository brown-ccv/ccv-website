import { getOpenIssues } from "@/lib/get-open-issues"

export async function GET(_req: Request): Promise<Response> {
  const openIssues = await getOpenIssues()
  return new Response(JSON.stringify(openIssues), {
    headers: { "Content-Type": "application/json" },
  })
}
