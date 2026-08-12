import Image from "next/image";

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export default function BrandLogo({ size = 48, className = "" }: BrandLogoProps) {
  return (
    <Image
      src="/canone-logo.png"
      alt="Logo Canonê"
      width={size}
      height={size}
      unoptimized
      className={`clip-corner border border-[#FF4D00]/35 bg-white p-0.5 object-contain shadow-sm ${className}`}
    />
  );
}
