/** Pictures creators uploaded. Public, because they appear on public pages. */
export function pictureUrl(path: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/page-images/${path}`;
}
