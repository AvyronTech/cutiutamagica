const room = "/atelier/construction/atelier-";

export function AtelierRoom({ priority = false }: { priority?: boolean }) {
  return (
    <picture className="assembly-room" aria-hidden="true">
      <source type="image/avif" media="(max-width: 767px)" srcSet={room + "768.avif"} />
      <source
        type="image/avif"
        srcSet={`${room}768.avif 768w, ${room}1536.avif 1536w, ${room}2560.avif 2560w, ${room}4096.avif 4096w`}
        sizes="100vw"
      />
      <img
        src={room + "fallback.webp"}
        alt=""
        width={1536}
        height={1024}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
      />
    </picture>
  );
}
