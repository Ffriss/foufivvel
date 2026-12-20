import Link from 'next/link'

export const CATEGORY_LABELS: Record<string, string> = {
  tshirt: 'T-Shirts',
  hoodie: 'Hoodies',
  sweater: 'Sweaters',
}

export type Product = {
  id: number | string
  name: string
  price: number | null
  size?: string | null
  category?: string | null
  image_url: string | string[] | null
  is_sold?: boolean | null
}

/** การ์ดสินค้าในธีมเทาอ่อน ใช้ในหน้าแรกและหน้า shop */
export default function ProductCard({ product }: { product: Product }) {
  const image = Array.isArray(product.image_url) ? product.image_url[0] : product.image_url
  const sold = !!product.is_sold
  const meta = [product.category ? CATEGORY_LABELS[product.category] ?? product.category : null, product.size]
    .filter(Boolean)
    .join(' · ')

  return (
    <Link
      href={`/product/${product.id}`}
      className="group block bg-white rounded-2xl p-2.5 no-underline text-ink transition-shadow duration-300 hover:shadow-[0_8px_24px_rgba(0,0,0,0.06)]"
    >
      <div className="relative aspect-[4/5] rounded-xl overflow-hidden bg-canvas">
        {image && (
          <img
            src={image}
            alt={product.name}
            className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ${sold ? 'grayscale opacity-55' : ''}`}
            onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
          />
        )}
        <span
          className={`absolute top-2.5 left-2.5 text-xs px-2.5 py-0.5 rounded-full ${
            sold ? 'bg-ink text-white' : 'bg-white/90 text-ink'
          }`}
        >
          {sold ? 'Out of Stock' : 'In Stock'}
        </span>
      </div>

      <div className="flex justify-between items-end gap-3 px-1.5 pt-3 pb-1.5">
        <div className="min-w-0">
          <h3 className="text-[15px] font-medium truncate">{product.name}</h3>
          {meta && <p className="text-[13px] text-mute">{meta}</p>}
        </div>
        <span className={`shrink-0 ${sold ? 'text-mute line-through' : 'font-semibold'}`}>
          ฿{product.price?.toLocaleString()}
        </span>
      </div>
    </Link>
  )
}
