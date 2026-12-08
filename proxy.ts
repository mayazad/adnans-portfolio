import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Refreshes the Supabase session cookie and keeps signed-out visitors out of
// /admin. Admin pages and server actions still check is_admin() themselves.
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  // Not connected yet: admin pages show setup steps instead.
  if (!url || !key) return NextResponse.next()

  let response = NextResponse.next({ request })
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })

  const { data: { user } } = await supabase.auth.getUser()
  const isLogin = request.nextUrl.pathname === '/admin/login'
  if (!user && !isLogin) {
    return NextResponse.redirect(new URL('/admin/login', request.url))
  }
  return response
}

export const config = {
  matcher: ['/admin/:path*'],
}
