export default function PublicLogo({
  className = "w-36",
  dark = false,
  variant,
}: {
  className?: string;
  dark?: boolean;
  variant?: "light" | "dark";
}) {
  const customLogo = process.env.NEXT_PUBLIC_ACADEMY_LOGO_URL;
  const useDark = variant ? variant === "dark" : dark;
  const src = customLogo || (useDark ? "/logo-on-dark.png" : "/logo.png");
  return (
    <span className={`relative block aspect-[4/1] shrink-0 overflow-hidden ${className}`}>
      <img
        src={src}
        alt="Acadivo"
        draggable={false}
        className={
          customLogo
            ? "h-full w-full object-contain"
            : "absolute left-[-13%] top-[-70%] w-[126%] max-w-none"
        }
      />
    </span>
  );
}
