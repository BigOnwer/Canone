import type { NextAuthConfig } from "next-auth";

export const authConfig: NextAuthConfig = {
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [],
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const { pathname } = nextUrl;

      // Routes that don't require auth
      const publicPaths = ["/", "/login", "/cadastro", "/esqueci-senha", "/redefinir-senha", "/verificar-email", "/portal", "/cotacao"];
      const isPublic = publicPaths.some(p => pathname === p || pathname.startsWith(p + "/"));

      // Redirect logged-in users away from auth pages
      if (isLoggedIn && (pathname.startsWith("/login") || pathname.startsWith("/cadastro"))) {
        return Response.redirect(new URL("/dashboard", nextUrl));
      }

      // Redireciona visitantes de rotas privadas para a página inicial.
      if (!isLoggedIn && !isPublic) {
        return Response.redirect(new URL("/", nextUrl));
      }

      return true;
    },
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = (user as typeof user & { role?: string }).role;
        token.authVersion = (user as typeof user & { authVersion?: number }).authVersion ?? 0;
      }
      if (trigger === "update") {
        const update = session as { name?: unknown; image?: unknown; email?: unknown } | undefined;
        if (typeof update?.name === "string" && update.name.trim()) {
          token.name = update.name.trim();
        }
        if (typeof update?.image === "string") token.picture = update.image;
        if (typeof update?.email === "string" && update.email.trim()) token.email = update.email.trim();
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string;
        (session.user as typeof session.user & { role?: unknown }).role = token.role;
        (session.user as typeof session.user & { authVersion?: unknown }).authVersion = token.authVersion;
      }
      return session;
    },
  },
};
