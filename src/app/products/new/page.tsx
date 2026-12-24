import { getText } from '@/text'
import { addProductAction } from '../actions'
import { ProductForm } from '../product-form'
import { ProductScreen } from '../product-screen'

export default function AddProductPage() {
  const text = getText()
  return (
    <ProductScreen title={text.product.addTitle} back={{ href: '/products', words: text.product.back }}>
      <ProductForm text={text.productForm} action={addProductAction} />
    </ProductScreen>
  )
}
