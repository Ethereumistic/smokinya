import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import ConvexProvider from '../integrations/convex/provider'
import appCss from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({ meta: [{ charSet: 'utf-8' }, { name: 'viewport', content: 'width=device-width, initial-scale=1' }, { title: 'Caravans Echoray' }], links: [{ rel: 'stylesheet', href: appCss }] }),
  shellComponent: RootDocument,
})
function RootDocument({ children }: { children: React.ReactNode }) { return <html lang="en" suppressHydrationWarning><head><HeadContent /></head><body className="min-h-screen bg-[#07090d] text-white antialiased"><ConvexProvider>{children}</ConvexProvider><Scripts /></body></html> }
