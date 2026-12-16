import { Upload } from "lucide-react";
import { storeText } from "@/i18n/storefront";
import { useState, useRef, useEffect, useId, type RefObject } from "react";
import { cropGeometry, effectivePpi, initialCrop, workshopCropSize } from "@/lib/workshop";
import { imageDimensions, type WorkshopPhotoPreview } from "@/lib/workshop-image";

type Props = {
  width: number;
  height: number;
  label: string;
  onRemove?: () => void;
  inactive?: boolean;
  onSelect?: () => void;
  onOriginal?: (image: ImageBitmap | null) => void;
  onChange: (preview: WorkshopPhotoPreview | null) => void;
  onPending?: (pending: boolean) => void;
  fileInput?: RefObject<HTMLInputElement | null>;
};
export default function PhotoEditor({
  width,
  height,
  label,
  onChange,
  onPending,
  onOriginal,
  onRemove,
  onSelect,
  inactive = false,
  fileInput,
}: Props) {
  const id = useId(),
    sequence = useRef(0),
    pendingDecode = useRef(false),
    canvas = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<ImageBitmap | null>(null),
    [fileName, setFileName] = useState(""),
    [crop, setCrop] = useState(initialCrop),
    [error, setError] = useState("");
  useEffect(
    () => () => {
      photo?.close();
    },
    [photo],
  );
  useEffect(
    () => () => {
      sequence.current++;
    },
    [],
  );
  useEffect(() => {
    onOriginal?.(photo);
  }, [onOriginal, photo]);
  const callbacks = useRef({ onChange, onPending });
  callbacks.current = { onChange, onPending };
  useEffect(() => {
    const c = canvas.current;
    if (!photo || !c || inactive) {
      callbacks.current.onChange(null);
      callbacks.current.onPending?.(pendingDecode.current);
      return;
    }
    const source = photo;
    const framing = { ...crop, sourceWidth: source.width, sourceHeight: source.height };
    const size = workshopCropSize(framing, width, height);
    c.width = size.width;
    c.height = size.height;
    const ctx = c.getContext("2d", { alpha: false });
    if (!ctx) {
      callbacks.current.onChange(null);
      callbacks.current.onPending?.(pendingDecode.current);
      return;
    }
    callbacks.current.onPending?.(true);
    const { scale, dx, dy } = cropGeometry(source.width, source.height, c.width, c.height, framing);
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.translate(c.width / 2 + dx, c.height / 2 + dy);
    ctx.rotate((crop.angle * Math.PI) / 180);
    ctx.scale(scale, scale);
    ctx.drawImage(source, -source.width / 2, -source.height / 2);
    ctx.restore();
    let active = true;
    let url: string | undefined;
    c.toBlob((blob) => {
      if (!active) return;
      if (blob) {
        url = URL.createObjectURL(blob);
        callbacks.current.onChange({ blob, url, crop: framing });
      } else {
        callbacks.current.onChange(null);
        setError("Imaginea nu a putut fi pregătită.");
      }
      callbacks.current.onPending?.(pendingDecode.current);
    }, "image/png");
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [photo, crop, width, height, inactive]);
  async function accept(file?: File) {
    if (!file) return;
    const seq = ++sequence.current;
    pendingDecode.current = true;
    callbacks.current.onPending?.(true);
    try {
      if (file.size > 8 * 1024 * 1024) throw new Error("Fișierul depășește 8 MB.");
      imageDimensions(new Uint8Array(await file.arrayBuffer()), file.type);
      const decoded = await createImageBitmap(file, { imageOrientation: "from-image" });
      if (seq !== sequence.current) {
        decoded.close();
        return;
      }
      pendingDecode.current = false;
      onSelect?.();
      setPhoto(decoded);
      setFileName(file.name);
      setCrop(initialCrop);
      setError("");
    } catch (e) {
      if (seq === sequence.current) {
        pendingDecode.current = false;
        callbacks.current.onPending?.(pendingDecode.current);
        setError(e instanceof Error ? e.message : "Imaginea nu poate fi deschisă.");
      }
    }
  }
  const ownInput = useRef<HTMLInputElement>(null);
  const inputRef = fileInput ?? ownInput;
  function clear() {
    sequence.current++;
    pendingDecode.current = false;
    onRemove?.();
    if (inputRef.current) inputRef.current.value = "";
    setPhoto(null);
    setFileName("");
    callbacks.current.onChange(null);
    callbacks.current.onPending?.(pendingDecode.current);
    setCrop(initialCrop);
    setError("");
  }
  const ppi = photo ? Math.floor(effectivePpi(photo.width, photo.height, width, height, crop)) : 0;
  return (
    <section aria-label={storeText(label)} className="work-photo">
      <label
        htmlFor={id}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void accept(e.dataTransfer.files[0]);
        }}
      >
        <strong>{storeText(label)}</strong>
        <span id={id + "-help"}>
          {storeText("Alege sau trage o fotografie · JPG, PNG · maximum 8 MB")}
        </span>
        <small>
          {width} × {height} mm · {storeText("Încadrare la dimensiunea capacului")}
        </small>
        <span className="work-file-action">
          <Upload size={16} aria-hidden />
          {storeText("Încarcă fotografia")}
        </span>
        {fileName && (
          <small className="work-file-name" aria-live="polite">
            {fileName}
          </small>
        )}
        <input
          ref={inputRef}
          id={id}
          type="file"
          aria-label={label}
          aria-describedby={id + "-help"}
          accept="image/png,image/jpeg"
          onChange={(e) => void accept(e.target.files?.[0])}
        />
      </label>
      {error && <p role="alert">{storeText(error)}</p>}
      {photo && !inactive && (
        <>
          <canvas ref={canvas} aria-label={storeText("Încadrare") + " · " + label} />
          <div className="work-crop">
            {(["zoom", "x", "y"] as const).map((field, i) => (
              <label key={field}>
                {storeText(["Apropiere", "Orizontal", "Vertical"][i])}
                <input
                  type="range"
                  min={field === "zoom" ? 1 : -1}
                  max={field === "zoom" ? 4 : 1}
                  step=".01"
                  value={crop[field]}
                  onChange={(e) => {
                    callbacks.current.onPending?.(true);
                    setCrop({ ...crop, [field]: Number(e.target.value) });
                  }}
                />
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              callbacks.current.onPending?.(true);
              setCrop({ ...crop, angle: (crop.angle + 90) % 360 });
            }}
          >
            {storeText("Rotește 90°")}
          </button>
          <button type="button" onClick={clear}>
            {storeText("Elimină fotografia")}
          </button>
          <p role="status">
            {storeText(ppi)}
            {storeText(" PPI la dimensiunea profilului.")}{" "}
            {storeText(
              ppi < 80
                ? "Rezoluție insuficientă pentru imprimare."
                : ppi < 180
                  ? "Imaginea poate apărea mai puțin clară."
                  : "Detaliu potrivit pentru această suprafață.",
            )}
          </p>
        </>
      )}
    </section>
  );
}
