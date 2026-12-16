const room = "/atelier/construction/bench-v2-";

export function AtelierRoom() {
  return (
    <picture className="assembly-room" aria-hidden="true">
      <source type="image/avif" media="(max-width: 767px)" srcSet={room + "768.avif"} />
      <source media="(max-width: 767px)" srcSet={room + "768.webp"} />
      <source
        type="image/avif"
        srcSet={`${room}768.avif 768w, ${room}1152.avif 1152w, ${room}1536.avif 1536w`}
        sizes="(max-width: 1050px) 58vw, (max-width: 1450px) 62vw, 900px"
      />
      <img
        src={room + "1536.webp"}
        alt=""
        width={1536}
        height={1024}
        loading="lazy"
        decoding="async"
      />
    </picture>
  );
}
