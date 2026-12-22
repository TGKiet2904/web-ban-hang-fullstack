import { Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Heart, Menu, Search, ShoppingBag, User, X, ChevronRight, Star, Package } from 'lucide-react';
import { api } from './services/api';
import { useAuth } from './context/AuthContext';
import { useCart } from './context/CartContext';
import { AdminApp } from './pages/AdminApp';

function Layout({ children }) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const { items } = useCart();
  const navigate = useNavigate();
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  return <>
    <header className="header">
      <div className="container nav">
        <button className="icon-button mobile-only" onClick={() => setOpen(!open)} aria-label="Menu"><Menu /></button>
        <Link className="brand" to="/"><span>NOVA</span><b>SHOP</b></Link>
        <nav className={open ? 'nav-links open' : 'nav-links'}>
          <Link to="/" onClick={() => setOpen(false)}>Trang chủ</Link>
          <Link to="/shop" onClick={() => setOpen(false)}>Sản phẩm</Link>
          <Link to="/shop?sort=popular" onClick={() => setOpen(false)}>Bán chạy</Link>
          <Link to="/shop?sort=newest" onClick={() => setOpen(false)}>Hàng mới</Link>
        </nav>
        <div className="nav-actions">
          <Link className="icon-button" to="/shop" aria-label="Tìm kiếm"><Search /></Link>
          {user ? <Link className="icon-button" to="/account" aria-label="Tài khoản"><User /></Link> : <Link className="icon-button" to="/login" aria-label="Đăng nhập"><User /></Link>}
          <Link className="icon-button cart-button" to="/cart" aria-label="Giỏ hàng"><ShoppingBag />{count > 0 && <span>{count}</span>}</Link>
        </div>
      </div>
    </header>
    <main>{children}</main>
    <footer>
      <div className="container footer-grid">
        <div><div className="brand footer-brand"><span>NOVA</span><b>SHOP</b></div><p>Nền tảng mua sắm hiện đại, giao hàng toàn quốc.</p></div>
        <div><h4>Hỗ trợ</h4><Link to="/account">Theo dõi đơn hàng</Link><a href="#policies">Chính sách đổi trả</a><Link to="/feedback">Liên hệ</Link></div>
        <div><h4>Danh mục</h4><Link to="/shop">Tất cả sản phẩm</Link><Link to="/shop?sort=popular">Bán chạy</Link><Link to="/shop?sort=newest">Hàng mới</Link></div>
        <div><h4>Nhận ưu đãi</h4><div className="newsletter"><input placeholder="Email của bạn" /><button onClick={e => e.preventDefault()}>Đăng ký</button></div></div>
      </div>
      <div className="container copyright">© 2026 Nova Shop. All rights reserved.</div>
    </footer>
  </>;
}

function formatPrice(value) { return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value); }

function ProductCard({ product }) {
  const { add } = useCart();
  return <article className="product-card">
    <Link to={`/product/${product.slug}`} className="product-image">
      {product.images?.[0] ? <img src={product.images[0]} alt={product.name} /> : <div className="image-placeholder"><Package /></div>}
      {product.compareAtPrice && <span className="badge">-{Math.round((1-product.price/product.compareAtPrice)*100)}%</span>}
      <button className="wish" aria-label="Yêu thích" onClick={e => e.preventDefault()}><Heart /></button>
    </Link>
    <div className="product-info">
      <small>{product.brand || product.category?.name || 'Nova'}</small>
      <Link to={`/product/${product.slug}`}><h3>{product.name}</h3></Link>
      <div className="rating"><Star fill="currentColor" /> {product.rating || 5} <span>({product.reviewCount || 0})</span></div>
      <div className="price-row"><strong>{formatPrice(product.price)}</strong>{product.compareAtPrice && <del>{formatPrice(product.compareAtPrice)}</del>}</div>
      <button className="add-button" onClick={() => add(product)}>Thêm vào giỏ</button>
    </div>
  </article>;
}

function Home() {
  const [products, setProducts] = useState([]);
  useEffect(() => { api.get('/products?limit=8').then(r => setProducts(r.data.items)).catch(() => setProducts([])); }, []);
  return <Layout>
    <section className="hero">
      <div className="container hero-grid">
        <div className="hero-copy"><span className="eyebrow">BỘ SƯU TẬP MỚI</span><h1>Phong cách.<br/><em>Đỉnh cao.</em></h1><p>Khám phá những xu hướng mới nhất với chất lượng được chọn lọc kỹ lưỡng.</p><Link className="primary-button" to="/shop">Mua sắm ngay <ChevronRight /></Link></div>
        <div className="hero-art"><div className="hero-circle"></div><img src="https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=900&q=85" alt="Bộ sưu tập thời trang" /></div>
      </div>
    </section>
    <section className="container section"><div className="section-heading"><div><span>Dành cho bạn</span><h2>Sản phẩm nổi bật</h2></div><Link to="/shop">Xem tất cả <ChevronRight /></Link></div>
      {products.length ? <div className="product-grid">{products.map(p => <ProductCard key={p._id} product={p} />)}</div> : <div className="empty-state">Chưa có sản phẩm. Hãy chạy seed để tạo dữ liệu mẫu.</div>}
    </section>
  </Layout>;
}

function Shop() {
  const [data, setData] = useState({ items: [], pages: 1, total: 0 });
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => { setLoading(true); api.get('/products', { params: { search: query || undefined, limit: 12 } }).then(r => setData(r.data)).finally(() => setLoading(false)); }, [query]);
  return <Layout><div className="container shop-page">
    <aside className="filters"><h3>Bộ lọc</h3><label>Tìm kiếm<div className="search-box"><Search/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Tên sản phẩm"/></div></label></aside>
    <section><div className="shop-heading"><div><span>Khám phá</span><h1>Tất cả sản phẩm</h1></div><small>{data.total} sản phẩm</small></div>
      {loading ? <div className="empty-state">Đang tải...</div> : data.items.length ? <div className="product-grid">{data.items.map(p => <ProductCard key={p._id} product={p}/>)}</div> : <div className="empty-state">Không tìm thấy sản phẩm phù hợp.</div>}
    </section>
  </div></Layout>;
}

function ProductDetail() {
  const { slug } = useParams();
  const [product, setProduct] = useState(null);
  const [qty, setQty] = useState(1);
  const { add } = useCart();
  useEffect(() => { api.get(`/products/${slug}`).then(r => setProduct(r.data)).catch(() => setProduct(null)); }, [slug]);
  if (!product) return <Layout><div className="container empty-state">Đang tải hoặc sản phẩm không tồn tại.</div></Layout>;
  return <Layout><div className="container product-detail">
    <div className="gallery">{product.images?.[0] ? <img src={product.images[0]} alt={product.name}/> : <div className="image-placeholder"><Package/></div>}</div>
    <div className="detail-info"><small>{product.brand}</small><h1>{product.name}</h1><div className="rating"><Star fill="currentColor"/> {product.rating || 5} <span>({product.reviewCount || 0} đánh giá)</span></div><strong className="detail-price">{formatPrice(product.price)}</strong><p>{product.description}</p>
      <div className="stock">Còn {product.stock} sản phẩm</div>
      <div className="detail-actions"><div className="quantity"><button onClick={() => setQty(Math.max(1,qty-1))}>−</button><span>{qty}</span><button onClick={() => setQty(qty+1)}>+</button></div><button className="primary-button" onClick={() => add(product,qty)}>Thêm vào giỏ</button></div>
    </div>
  </div></Layout>;
}

function AuthPage({ mode }) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name:'', email:'', password:'' });
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault(); setError('');
    try { await (mode === 'register' ? register(form.name,form.email,form.password) : login(form.email,form.password)); navigate('/account'); }
    catch (err) { setError(err.message || 'Đăng nhập thất bại'); }
  }
  return <Layout><div className="auth-page"><form className="auth-card" onSubmit={submit}>
    <h1>{mode === 'register' ? 'Tạo tài khoản' : 'Chào mừng trở lại'}</h1>
    {mode === 'register' && <label>Họ và tên<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>}
    <label>Email<input type="email" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
    <label>Mật khẩu<input type="password" required minLength={8} value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label>
    {error && <div className="form-error">{error}</div>}
    <button className="primary-button" type="submit">{mode === 'register' ? 'Đăng ký' : 'Đăng nhập'}</button>
    <p>{mode === 'register' ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'} <Link to={mode === 'register' ? '/login' : '/register'}>{mode === 'register' ? 'Đăng nhập' : 'Đăng ký'}</Link></p>
  </form></div></Layout>;
}

function CartPage() {
  const { items, update, remove } = useCart();
  const [coupon, setCoupon] = useState('');
  const subtotal = items.reduce((sum,item) => sum + (item.product?.price || 0)*item.quantity, 0);
  return <Layout><div className="container cart-page"><div><span className="eyebrow">Giỏ hàng</span><h1>Sản phẩm của bạn</h1>
    {items.length ? items.map(item => { const p = item.product; return <div className="cart-row" key={p._id || p}>
      <div className="cart-thumb">{p.images?.[0] ? <img src={p.images[0]} alt={p.name}/> : <Package/>}</div>
      <div className="cart-name"><h3>{p.name}</h3><small>{formatPrice(p.price)}</small></div>
      <div className="quantity"><button onClick={()=>update(p._id,item.quantity-1)}>−</button><span>{item.quantity}</span><button onClick={()=>update(p._id,item.quantity+1)}>+</button></div>
      <strong>{formatPrice(p.price*item.quantity)}</strong><button className="icon-button" onClick={()=>remove(p._id)}><X/></button>
    </div>; }) : <div className="empty-state">Giỏ hàng đang trống. <Link to="/shop">Tiếp tục mua sắm</Link></div>}
  </div><aside className="order-summary"><h2>Tóm tắt đơn hàng</h2><div><span>Tạm tính</span><strong>{formatPrice(subtotal)}</strong></div><div><span>Phí vận chuyển</span><strong>{subtotal >= 500000 ? 'Miễn phí' : formatPrice(30000)}</strong></div><div className="coupon"><input value={coupon} onChange={e=>setCoupon(e.target.value.toUpperCase())} placeholder="Mã giảm giá"/><button onClick={()=>sessionStorage.setItem('coupon',coupon)}>Áp dụng</button></div><div className="total"><span>Tổng cộng</span><strong>{formatPrice(subtotal + (subtotal && subtotal < 500000 ? 30000 : 0))}</strong></div><Link className="primary-button" to="/checkout">Thanh toán</Link></aside></div></Layout>;
}

function CheckoutPage() {
  const { user } = useAuth();
  const { items, setItems } = useCart();
  const navigate = useNavigate();
  const [address,setAddress] = useState({fullName:'',phone:'',line1:'',ward:'',district:'',city:''});
  const [payment,setPayment] = useState('COD');
  const [error,setError] = useState('');
  async function submit(e) {
    e.preventDefault(); setError('');
    try { await api.post('/orders',{address,paymentMethod:payment,couponCode:sessionStorage.getItem('coupon')||undefined}); setItems([]); sessionStorage.removeItem('coupon'); navigate('/account'); }
    catch(err){ setError(err.message || 'Không thể tạo đơn hàng'); }
  }
  if (!user) return <Navigate to="/login"/>;
  return <Layout><div className="container checkout-page"><form onSubmit={submit}><span className="eyebrow">Thanh toán</span><h1>Thông tin giao hàng</h1>
    <div className="form-grid">{[['fullName','Họ và tên'],['phone','Số điện thoại'],['line1','Địa chỉ'],['ward','Phường/Xã'],['district','Quận/Huyện'],['city','Tỉnh/Thành']].map(([key,label])=><label key={key}>{label}<input required value={address[key]} onChange={e=>setAddress({...address,[key]:e.target.value})}/></label>)}</div>
    <h2>Phương thức thanh toán</h2><label className="payment-option"><input type="radio" checked={payment==='COD'} onChange={()=>setPayment('COD')}/> Thanh toán khi nhận hàng (COD)</label><label className="payment-option"><input type="radio" checked={payment==='CARD'} onChange={()=>setPayment('CARD')}/> Thẻ nội địa / quốc tế (trở nên khả dụng khi có cổng thanh toán)</label>
    {error && <div className="form-error">{error}</div>}<button className="primary-button" disabled={!items.length} type="submit">Đặt hàng</button>
  </form></div></Layout>;
}

function AccountPage() {
  const { user, logout } = useAuth();
  const [orders,setOrders] = useState([]);
  useEffect(()=>{ if(user) api.get('/orders').then(r=>setOrders(r.data)).catch(()=>setOrders([])); },[user]);
  if (!user) return <Navigate to="/login"/>;
  return <Layout><div className="container account-page"><aside><h2>{user.name}</h2><p>{user.email}</p><button className="secondary-button" onClick={logout}>Đăng xuất</button></aside><section><h1>Đơn hàng của tôi</h1>
    {orders.length ? orders.map(o=><div className="order-card" key={o._id}><div><b>{o.orderNumber}</b><small>{new Date(o.createdAt).toLocaleDateString('vi-VN')}</small></div><span className={`status ${o.status}`}>{o.status}</span><strong>{formatPrice(o.total)}</strong></div>) : <div className="empty-state">Bạn chưa có đơn hàng nào.</div>}
  </section></div></Layout>;
}

function AdminGuard({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="admin-loading">Đang xác thực tài khoản…</div>;
  if (!user) return <Navigate to="/login" replace/>;
  if (user.role !== 'admin') return <Navigate to="/" replace/>;
  return children;
}

function FeedbackPage() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ error: '', success: '' });
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setNotice({ error: '', success: '' });
    try {
      const { data } = await api.post('/feedback', form);
      setNotice({ error: '', success: data.message || 'Đã gửi phản hồi thành công.' });
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (reason) { setNotice({ error: reason.message || 'Không thể gửi phản hồi.', success: '' }); }
    finally { setBusy(false); }
  }
  return <Layout><div className="container feedback-page"><form className="auth-card" onSubmit={submit}><span className="eyebrow">CHÚNG TÔI LUÔN LẮNG NGHE</span><h1>Liên hệ & phản hồi</h1><p>Gửi câu hỏi hoặc góp ý, đội ngũ Nova Shop sẽ tiếp nhận và phản hồi sớm.</p>
    <label>Họ và tên<input required minLength="2" maxLength="100" value={form.name} onChange={event => setForm({ ...form, name: event.target.value })}/></label>
    <label>Email<input required type="email" maxLength="254" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })}/></label>
    <label>Chủ đề<input required minLength="3" maxLength="160" value={form.subject} onChange={event => setForm({ ...form, subject: event.target.value })}/></label>
    <label>Nội dung<textarea required minLength="10" maxLength="4000" rows="5" value={form.message} onChange={event => setForm({ ...form, message: event.target.value })}/></label>
    {notice.error && <div className="form-error" role="alert">{notice.error}</div>}{notice.success && <div className="form-success" role="status">{notice.success}</div>}
    <button className="primary-button" disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi phản hồi'}</button>
  </form></div></Layout>;
}

export default function App() {
  return <Routes>
    <Route path="/" element={<Home/>}/>
    <Route path="/shop" element={<Shop/>}/>
    <Route path="/product/:slug" element={<ProductDetail/>}/>
    <Route path="/login" element={<AuthPage mode="login"/>}/>
    <Route path="/register" element={<AuthPage mode="register"/>}/>
    <Route path="/cart" element={<CartPage/>}/>
    <Route path="/checkout" element={<CheckoutPage/>}/>
    <Route path="/account" element={<AccountPage/>}/>
    <Route path="/feedback" element={<FeedbackPage/>}/>
    <Route path="/admin/*" element={<AdminGuard><AdminApp/></AdminGuard>}/>
    <Route path="*" element={<Navigate to="/"/>}/>
  </Routes>;
}
