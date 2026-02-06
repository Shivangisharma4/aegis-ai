import NextAuth from "next-auth";
import GoogleProvider from "next-auth/providers/google";

const handler = NextAuth({
    providers: [
        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        }),
    ],
    pages: {
        signIn: "/",
    },
    callbacks: {
        async session({ session, token }) {
            // Add user ID to session
            if (session.user) {
                session.user.id = token.sub as string;
            }
            return session;
        },
    },
});

export { handler as GET, handler as POST };
