import 'dotenv/config';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import Category from './models/Category.js';
import Product from './models/Product.js';
import Coupon from './models/Coupon.js';
import Order from './models/Order.js';
import Feedback from './models/Feedback.js';
import Cart from './models/Cart.js';
import ReturnRequest from './models/ReturnRequest.js';
import InventoryLog from './models/InventoryLog.js';

await connectDB(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/web_ban_hang');
await Promise.all([User.deleteMany({}), Category.deleteMany({}), Product.deleteMany({}), Coupon.deleteMany({}), Order.deleteMany({}), Feedback.deleteMany({}), Cart.deleteMany({}), ReturnRequest.deleteMany({}), InventoryLog.deleteMany({})]);

const admin = await User.create({ name: 'Nova Administrator', email: 'admin@novashop.vn', password: 'Admin@123', role: 'admin' });
const users = await Promise.all([
  User.create({ name: 'Nguyễn Văn An', email: 'customer@novashop.vn', password: 'Customer@123', role: 'customer' }),
  User.create({ name: 'Trần Minh Anh', email: 'minhanh@novashop.vn', password: 'Customer@123', role: 'customer' }),
  User.create({ name: 'Lê Hoàng Nam', email: 'hoangnam@novashop.vn', password: 'Customer@123', role: 'customer' }),
  User.create({ name: 'Phạm Thu Hà', email: 'thuha@novashop.vn', password: 'Customer@123', role: 'customer' })
]);

const categories = await Category.insertMany([
  { name: 'Thời trang nam', slug: 'thoi-trang-nam', order: 1 },
  { name: 'Thời trang nữ', slug: 'thoi-trang-nu', order: 2 },
  { name: 'Phụ kiện', slug: 'phu-kien', order: 3 },
  { name: 'Giày dép', slug: 'giay-dep', order: 4 }
]);

const images = [
  'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=700&q=85',
  'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=700&q=85',
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=700&q=85',
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=700&q=85',
  'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=700&q=85',
  'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=700&q=85',
  'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=700&q=85',
  'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=700&q=85'
];
const names = ['Áo thun Essentials','Áo khoác da Urban','Giày sneaker Velocity','Đồng hồ Chrono','Quần linen Relax','Túi xách Studio','Giày cao gót Muse','Váy linen Summer'];
const brands = ['Nova','Urban','Velocity','Chrono','Relax','Studio','Muse','Élan'];
const products = await Product.insertMany(names.map((name, i) => ({
  name, slug: name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,''),
  brand: brands[i], category: categories[i % categories.length]._id, description: `${name} được thiết kế hiện đại, chất liệu cao cấp và phù hợp cho nhiều hoàn cảnh.`,
  shortDescription: 'Thiết kế hiện đại, chất lượng cao',
  images: [images[i]], price: [349000,1299000,1890000,2490000,520000,890000,1150000,760000][i],
  costPrice: [210000,780000,1120000,1550000,310000,530000,690000,450000][i],
  compareAtPrice: i % 3 === 0 ? [449000,1599000,2290000,2990000,620000,1090000,1390000,960000][i] : undefined,
  stock: 20 + i * 4, rating: 4 + (i % 2) * 0.5, reviewCount: 12 + i * 7, sold: 30 + i * 18, featured: i < 6,
  tags: ['premium','new']
})));
await InventoryLog.insertMany(products.map(product => ({
  product: product._id, actor: admin._id, change: product.stock, before: 0, after: product.stock, reason: 'Seed initial inventory'
})));
await Coupon.create({ code: 'WELCOME10', type: 'percent', value: 10, minimumOrder: 500000, usageLimit: 1000, expiresAt: new Date('2027-12-31') });

const address = { fullName: 'Khách hàng Nova', phone: '0901234567', line1: '12 Nguyễn Huệ', ward: 'Bến Nghé', district: 'Quận 1', city: 'TP. Hồ Chí Minh' };
const sampleOrders = [
  { day: 1, user: users[0], productIndexes: [0, 2], quantities: [1, 1], status: 'delivered', paymentStatus: 'paid' },
  { day: 3, user: users[1], productIndexes: [1], quantities: [1], status: 'delivered', paymentStatus: 'paid' },
  { day: 8, user: users[0], productIndexes: [3, 5], quantities: [1, 1], status: 'delivered', paymentStatus: 'paid' },
  { day: 18, user: users[2], productIndexes: [2, 4], quantities: [1, 2], status: 'delivered', paymentStatus: 'paid' },
  { day: 40, user: users[3], productIndexes: [6, 7], quantities: [1, 1], status: 'delivered', paymentStatus: 'paid' },
  { day: 0, user: users[1], productIndexes: [0], quantities: [1], status: 'pending', paymentStatus: 'pending' }
];
const seededOrders = await Order.insertMany(sampleOrders.map((sample, index) => {
  const items = sample.productIndexes.map((productIndex, itemIndex) => {
    const product = products[productIndex];
    return { product: product._id, name: product.name, image: product.images[0], price: product.price, costPrice: product.costPrice, quantity: sample.quantities[itemIndex] };
  });
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shippingFee = subtotal >= 500000 ? 0 : 30000;
  const createdAt = new Date(Date.now() - sample.day * 24 * 60 * 60 * 1000);
  return {
    orderNumber: `WBH-SEED-${String(index + 1).padStart(3, '0')}`,
    user: sample.user._id, items, shippingAddress: address, subtotal, discount: 0, shippingFee, total: subtotal + shippingFee,
    paymentMethod: 'COD', paymentStatus: sample.paymentStatus, status: sample.status,
    statusHistory: [{ status: 'pending', note: 'Đơn hàng mẫu', at: createdAt }, ...(sample.status === 'delivered' ? [{ status: 'delivered', note: 'Đơn mẫu đã hoàn thành', at: createdAt }] : [])],
    createdAt, updatedAt: createdAt
  };
}));
await ReturnRequest.create({
  order: seededOrders[1]._id,
  user: seededOrders[1].user,
  type: 'return',
  reason: 'Sản phẩm bị lỗi đường may, xin hỗ trợ đổi hoặc trả hàng.',
  status: 'requested'
});
await Feedback.insertMany([
  { name: users[0].name, email: users[0].email, subject: 'Hỏi về thời gian giao hàng', message: 'Shop cho mình hỏi đơn hàng giao tới Quận 1 mất khoảng bao lâu ạ?', status: 'new', createdAt: new Date(Date.now() - 2 * 86400000) },
  { name: users[1].name, email: users[1].email, subject: 'Đổi kích cỡ sản phẩm', message: 'Mình muốn đổi size áo vừa nhận, vui lòng hướng dẫn giúp mình nhé.', status: 'in_progress', adminNote: 'Đã liên hệ khách hàng qua email.', createdAt: new Date(Date.now() - 4 * 86400000) },
  { name: users[2].name, email: users[2].email, subject: 'Góp ý đóng gói', message: 'Sản phẩm tốt, mong shop có thêm lựa chọn đóng gói quà tặng.', status: 'responded', adminNote: 'Cảm ơn góp ý, chúng tôi sẽ bổ sung.', respondedAt: new Date(), createdAt: new Date(Date.now() - 12 * 86400000) }
]);

console.log('Seed completed');
console.log('Admin: admin@novashop.vn / Admin@123');
console.log('Customer: customer@novashop.vn / Customer@123');
console.log(`Seeded ${users.length} customers, ${sampleOrders.length} orders, and 3 feedback messages.`);
process.exit(0);
