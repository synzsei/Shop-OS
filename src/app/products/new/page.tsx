import { StoreScreen } from '@/app/store-screen'
import { getText } from '@/text'
import { addProductAction } from '../actions'
import { ProductForm } from '../product-form'

export default function AddProductPage() {
  const text = getText()
  return (
    <StoreScreen title={text.product.addTitle} back={{ href: '/products', words: text.product.back }}>
      <ProductForm text={text.productForm} action={addProductAction} />
    </StoreScreen>
  )
}
