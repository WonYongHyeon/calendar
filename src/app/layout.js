import { AntdRegistry } from "@ant-design/nextjs-registry";
import Script from "next/script";
import ThemeToggle from "./ThemeToggle";
import "./globals.css";

export const metadata = {
  title: "해블린 일정표",
  description: "해블린 월간 일정표",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("haevelyn-theme");if(!t)t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme="light";}`,
          }}
        />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-dynamic-subset.min.css"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <AntdRegistry>
          {children}
          <ThemeToggle />
        </AntdRegistry>
      </body>
    </html>
  );
}
