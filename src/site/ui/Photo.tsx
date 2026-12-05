import { photo, photoVariants, srcSetFor } from '@/lib/photos'

type PhotoProps = {
  /** nome do arquivo em src/assets/photos, sem extensão */
  name: string
  alt: string
  className?: string
  /** largura exibida, para o navegador escolher o tamanho certo (ex.: "(min-width: 1024px) 40vw, 100vw") */
  sizes?: string
  loading?: 'lazy' | 'eager'
  width?: number
  height?: number
}

/**
 * Foto da clínica em <picture> (AVIF → WebP → JPG/PNG). Não renderiza nada se a foto não
 * existir — use `hasPhoto(name)` para mostrar uma arte no lugar.
 */
export function Photo({ name, alt, className, sizes = '100vw', loading = 'lazy', width, height }: PhotoProps) {
  const list = photoVariants(name)
  const fallback = photo(name) ?? list[0]?.url
  if (!fallback) return null
  const avif = srcSetFor(list, 'avif')
  const webp = srcSetFor(list, 'webp')
  const jpeg = srcSetFor(list, 'jpeg') ?? srcSetFor(list, 'png')
  return (
    <picture>
      {avif && <source type="image/avif" srcSet={avif} sizes={sizes} />}
      {webp && <source type="image/webp" srcSet={webp} sizes={sizes} />}
      <img
        src={fallback}
        srcSet={jpeg && jpeg.includes(' ') ? jpeg : undefined}
        sizes={sizes}
        alt={alt}
        className={className}
        loading={loading}
        decoding="async"
        width={width}
        height={height}
      />
    </picture>
  )
}

export const hasPhoto = (name: string) => photoVariants(name).length > 0
