import { recreateDatabase } from '../support/database'

export default function setup() {
  return recreateDatabase('shop_os_test')
}
