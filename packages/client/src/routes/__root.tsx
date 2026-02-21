import { createRootRoute, Link, Outlet } from '@tanstack/react-router'
import { Search, Settings } from 'lucide-react'

function RootLayout() {
  return (
    <div className="min-h-screen" style={{ background: 'hsl(var(--background))' }}>
      <header
        className="border-b sticky top-0 z-50 backdrop-blur-sm"
        style={{
          borderColor: 'hsl(var(--border))',
          background: 'hsl(var(--background) / 0.95)',
        }}
      >
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-md flex items-center justify-center"
              style={{ background: 'hsl(var(--primary))' }}
            >
              <Search size={14} style={{ color: 'hsl(var(--primary-foreground))' }} />
            </div>
            <span className="font-semibold text-sm" style={{ color: 'hsl(var(--foreground))' }}>
              Product Search
            </span>
          </div>

          <nav className="flex items-center gap-1">
            <Link
              to="/"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm transition-colors cursor-pointer"
              style={{ color: 'hsl(var(--muted-foreground))' }}
              activeProps={{
                style: {
                  color: 'hsl(var(--foreground))',
                  background: 'hsl(var(--secondary))',
                },
              }}
              activeOptions={{ exact: true }}
            >
              <Search size={14} />
              Search
            </Link>
            <Link
              to="/admin"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm transition-colors cursor-pointer"
              style={{ color: 'hsl(var(--muted-foreground))' }}
              activeProps={{
                style: {
                  color: 'hsl(var(--foreground))',
                  background: 'hsl(var(--secondary))',
                },
              }}
            >
              <Settings size={14} />
              Admin
            </Link>
          </nav>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}

export const Route = createRootRoute({ component: RootLayout })
