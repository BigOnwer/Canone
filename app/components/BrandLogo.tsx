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
      className={`object-contain ${className}`}
    />
  );
}
