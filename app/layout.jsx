import "./globals.css";

export const metadata = {
  title: "Nova AI — Your personal assistant",
  description: "A smarter space to think, create, and get things done.",
  icons: { icon: "/favicon.svg" }
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}