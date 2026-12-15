const room = "/atelier/construction/bench-v2-";

export function AtelierRoom({ priority = false }: { priority?: boolean }) {
  return (
    <picture className="assembly-room" aria-hidden="true">
      <source type="image/avif" media="(max-width: 767px)" srcSet={room + "768.avif"} />
      <source media="(max-width: 767px)" srcSet={room + "768.webp"} />
      <source
        type="image/avif"
        srcSet={`${room}768.avif 768w, ${room}1152.avif 1152w, ${room}1536.avif 1536w`}
        sizes="100vw"
      />
      <img
        src={room + "1536.webp"}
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
