import { connectMongoDB } from "@/lib/mongodb";
import User from "@/models/User";
import NextAuth from "next-auth/next";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";

export const authOptions = {
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {},

      async authorize(credentials) {
        const email = String(credentials?.email || "")
          .toLowerCase()
          .trim();
        const password = String(credentials?.password || "");

        if (!email || !password) {
          return null;
        }

        try {
          await connectMongoDB();
          const user = await User.findOne({ email }).lean();

          if (!user || !user.password) {
            return null;
          }
          const passwordsMatch = await bcrypt.compare(password, user.password);

          if (!passwordsMatch) {
            return null;
          }

          // Only block if emailVerified is explicitly set to false
          if (user.emailVerified === false) {
            throw new Error("Please verify your email address before signing in.");
          }

          return {
            id: String(user._id),
            name: user.name || email.split("@")[0],
            email: String(user.email || email).toLowerCase().trim(),
            role: user.role || "MEMBER",
          };

          return {
            id: String(user._id),
            name: user.name || email.split("@")[0],
            email: String(user.email || email).toLowerCase().trim(),
            role: user.role || "MEMBER",
          };
        } catch (error) {
          console.error("NextAuth authorize error:", error);
          return null;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id || (user._id ? String(user._id) : token.id);
        if (user.email) {
          token.email = String(user.email).toLowerCase().trim();
        }
        if (user.role) {
          token.role = user.role;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session?.user && token) {
        session.user.id = token.id;
        if (token.email) {
          session.user.email = String(token.email).toLowerCase().trim();
        }
        if (token.role) {
          session.user.role = token.role;
        }
      }
      return session;
    },
  },
  session: {
    strategy: "jwt",
  },
  secret: process.env.NEXTAUTH_SECRET,
  pages: {
    signIn: "/auth/login",
  },
};

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };