/**
 * Isolated wrapper for server-generated QR SVG strings (16-project-structure-and-coding-standards.md §4).
 * Input must originate solely from qrService.getQrSvg() (qrcode library).
 */
export function QrSvgMarkup({ svg, className }: { svg: string; className?: string }) {
  return (
    <div
      className={className}
      role="img"
      aria-label="Store QR code"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
