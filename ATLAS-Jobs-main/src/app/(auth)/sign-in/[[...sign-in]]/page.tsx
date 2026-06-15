import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex items-center justify-center relative font-sans antialiased">
      {/* Background ambient light */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[350px] bg-[radial-gradient(ellipse_at_top,rgba(91,115,255,0.08),transparent_50%)] pointer-events-none -z-10" />
      <div className="w-full max-w-md p-6 flex flex-col items-center">
        <SignIn
          appearance={{
            variables: {
              colorPrimary: "#5b73ff",
              colorBackground: "#0f0f0f",
              colorForeground: "#ffffff",
              colorMutedForeground: "#a3a3a3",
              colorInput: "#171717",
              colorInputForeground: "#ffffff",
              colorBorder: "rgba(255, 255, 255, 0.08)",
            },
            elements: {
              card: "border border-white/[0.08] shadow-2xl bg-[#0f0f0f]/80 backdrop-blur-md rounded-2xl",
              socialButtonsBlockButton: "border border-white/[0.08] text-white hover:bg-white/[0.04] transition-colors",
              socialButtonsBlockButtonText: "text-white font-semibold",
              formButtonPrimary: "bg-[#5b73ff] hover:bg-[#5b73ff]/90 text-white font-semibold transition-all duration-200 active:scale-[0.98]",
              footerActionLink: "text-[#5b73ff] hover:text-[#5b73ff]/80 transition-colors",
              headerTitle: "text-white font-display font-extrabold text-2xl tracking-tight",
              headerSubtitle: "text-white/40 text-sm",
            },
          }}
        />
      </div>
    </div>
  );
}
