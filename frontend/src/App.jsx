import { Link, Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Heart, Menu, Search, ShoppingBag, User, X, ChevronRight, Star, Package } from 'lucide-react';
import { api } from './services/api';
import { useAuth } from './context/AuthContext';
import { useCart } from './context/CartContext';
import { useFavorites } from './context/FavoriteContext';
import { useToast } from './context/ToastContext';

const AdminApp = lazy(() => import('./pages/AdminApp').then(module => ({ default: module.AdminApp })));

function Layout({ children }) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const { items } = useCart();
  const { favorites } = useFavorites();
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
          <Link className="icon-button wishlist-nav" to="/wishlist" aria-label="Danh sách yêu thích"><Heart/>{favorites.length > 0 && <span>{favorites.length}</span>}</Link>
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

function formatPrice(value) {
  const amount = Number(value);
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number.isFinite(amount) ? amount : 0);
}

function normalizeProductResponse(payload) {
  const response = payload && typeof payload === 'object' ? payload : {};
  const items = Array.isArray(response.items) ? response.items.filter(item => item && typeof item === 'object') : [];
  return {
    items,
    page: Number.isFinite(Number(response.page)) ? Number(response.page) : 1,
    pages: Number.isFinite(Number(response.pages)) ? Number(response.pages) : 1,
    total: Number.isFinite(Number(response.total)) ? Number(response.total) : items.length
  };
}

function normalizeCategoryList(payload) {
  const categories = Array.isArray(payload) ? payload : payload?.items;
  return Array.isArray(categories) ? categories.filter(category => category && typeof category === 'object') : [];
}

function normalizeFilterMetadata(payload) {
  const response = payload && typeof payload === 'object' ? payload : {};
  const price = response.price && typeof response.price === 'object' ? response.price : {};
  return {
    brands: Array.isArray(response.brands) ? response.brands.filter(brand => typeof brand === 'string') : [],
    price: {
      min: Number.isFinite(Number(price.min)) ? Number(price.min) : 0,
      max: Number.isFinite(Number(price.max)) && Number(price.max) > 0 ? Number(price.max) : 5000000
    }
  };
}

function ProductCard({ product }) {
  const { add } = useCart();
  const { favorites, toggle } = useFavorites();
  const notify = useToast();
  const safeProduct = product && typeof product === 'object' ? product : null;
  const favoriteItems = Array.isArray(favorites) ? favorites : [];
  const isFavorite = safeProduct ? favoriteItems.some(item => item?._id === safeProduct._id) : false;
  async function addQuickly() {
    if (!safeProduct) return;
    try { await add(safeProduct); notify('Đã thêm sản phẩm vào giỏ hàng.'); }
    catch (error) { notify(error.message || 'Không thể thêm sản phẩm vào giỏ.', 'error'); }
  }
  function favorite(event) {
    event.preventDefault();
    event.stopPropagation();
    if (safeProduct) notify(toggle(safeProduct) ? 'Đã thêm vào danh sách yêu thích.' : 'Đã xóa khỏi danh sách yêu thích.');
  }
  if (!safeProduct) return null;
  return <article className="product-card">
    <Link to={`/product/${safeProduct.slug || ''}`} className="product-image">
      {Array.isArray(safeProduct.images) && typeof safeProduct.images[0] === 'string' && safeProduct.images[0] ? <img src={safeProduct.images[0]} alt={safeProduct.name || 'Sản phẩm'} /> : <div className="image-placeholder"><Package /></div>}
      {Number(safeProduct.compareAtPrice) > Number(safeProduct.price) && <span className="badge">-{Math.round((1-safeProduct.price/safeProduct.compareAtPrice)*100)}%</span>}
      <button className={`wish ${isFavorite ? 'is-favorite' : ''}`} aria-label={isFavorite ? 'Bỏ yêu thích' : 'Thêm yêu thích'} aria-pressed={isFavorite} onClick={favorite}><Heart fill={isFavorite ? 'currentColor' : 'none'}/></button>
    </Link>
    <div className="product-info">
      <small>{safeProduct.brand || safeProduct.category?.name || 'Nova'}</small>
      <Link to={`/product/${safeProduct.slug || ''}`}><h3>{safeProduct.name || 'Sản phẩm'}</h3></Link>
      <div className="rating"><Star fill="currentColor" /> {Number(safeProduct.rating) || 5} <span>({Number(safeProduct.reviewCount) || 0})</span></div>
      <div className="price-row"><strong>{formatPrice(safeProduct.price)}</strong>{Number(safeProduct.compareAtPrice) > Number(safeProduct.price) && <del>{formatPrice(safeProduct.compareAtPrice)}</del>}</div>
      <button className="add-button" onClick={addQuickly}>Thêm vào giỏ</button>
    </div>
  </article>;
}

function Home() {
  const [products, setProducts] = useState([]);
  useEffect(() => { api.get('/products?limit=8').then(response => setProducts(normalizeProductResponse(response?.data).items)).catch(() => setProducts([])); }, []);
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
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSort = searchParams.get('sort');
  const initialMode = searchParams.get('promo') === 'sale' ? 'sale' : ['newest', 'popular', 'price-asc', 'price-desc'].includes(initialSort) ? initialSort : '';
  const [data, setData] = useState({ items: [], pages: 1, total: 0, page: 1 });
  const [filters, setFilters] = useState({ search: '', category: '', brand: '', minPrice: '', maxPrice: '', mode: initialMode, page: 1 });
  const [metadata, setMetadata] = useState({ categories: [], brands: [], price: { min: 0, max: 5000000 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    Promise.allSettled([api.get('/products/categories'), api.get('/products/filters')]).then(([categoriesResult, filtersResult]) => {
      if (!active) return;
      const categories = categoriesResult.status === 'fulfilled' ? normalizeCategoryList(categoriesResult.value?.data) : [];
      const filtersData = filtersResult.status === 'fulfilled' ? normalizeFilterMetadata(filtersResult.value?.data) : normalizeFilterMetadata(null);
      setMetadata({ categories, ...filtersData });
      if (categoriesResult.status === 'rejected' || filtersResult.status === 'rejected') setError('Một số bộ lọc chưa tải được. Bạn vẫn có thể xem sản phẩm.');
    });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const sort = searchParams.get('sort');
    const nextMode = searchParams.get('promo') === 'sale' ? 'sale' : ['newest', 'popular', 'price-asc', 'price-desc'].includes(sort) ? sort : '';
    setFilters(current => current.mode === nextMode ? current : { ...current, mode: nextMode, page: 1 });
  }, [searchParams]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const params = {
      search: filters.search || undefined, category: filters.category || undefined, brand: filters.brand || undefined,
      minPrice: filters.minPrice || undefined, maxPrice: filters.maxPrice || undefined, page: filters.page, limit: 12,
      onSale: filters.mode === 'sale' ? 'true' : undefined,
      newest: filters.mode === 'newest' ? 'true' : undefined,
      sort: ['popular', 'price-asc', 'price-desc'].includes(filters.mode) ? filters.mode : undefined
    };
    api.get('/products', { params }).then(response => { if (active) setData(normalizeProductResponse(response?.data)); })
      .catch(reason => { if (active) setError(reason.message || 'Không thể tải sản phẩm.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filters]);
  const change = (key, value) => {
    setFilters(current => ({ ...current, [key]: value, page: 1 }));
    if (key === 'mode') {
      const next = new URLSearchParams(searchParams);
      next.delete('sort');
      next.delete('promo');
      if (value === 'sale') next.set('promo', 'sale');
      else if (value) next.set('sort', value);
      setSearchParams(next, { replace: true });
    }
  };
  const clearFilters = () => {
    setFilters({ search: '', category: '', brand: '', minPrice: '', maxPrice: '', mode: '', page: 1 });
    setSearchParams({}, { replace: true });
  };
  const priceMax = metadata.price?.max || 5000000;
  return <Layout><div className="container shop-page">
    <aside className="filters">
      <div className="filter-title"><h3>Bộ lọc</h3><button onClick={clearFilters}>Xóa tất cả</button></div>
      <label>Tìm kiếm<div className="search-box"><Search/><input value={filters.search} onChange={e => change('search', e.target.value)} placeholder="Tên sản phẩm"/></div></label>
      <label>Danh mục<select value={filters.category} onChange={e => change('category', e.target.value)}><option value="">Tất cả danh mục</option>{metadata.categories.map(category => <option value={category._id} key={category._id}>{category.name || 'Danh mục'}</option>)}</select></label>
      <label>Thương hiệu<select value={filters.brand} onChange={e => change('brand', e.target.value)}><option value="">Tất cả thương hiệu</option>{metadata.brands.map(brand => <option value={brand} key={brand}>{brand}</option>)}</select></label>
      <div className="filter-group"><b>Khoảng giá</b><div className="price-inputs"><input aria-label="Giá thấp nhất" type="number" min="0" placeholder="Từ" value={filters.minPrice} onChange={e => change('minPrice', e.target.value)}/><input aria-label="Giá cao nhất" type="number" min="0" placeholder="Đến" value={filters.maxPrice} onChange={e => change('maxPrice', e.target.value)}/></div><input className="price-slider" aria-label="Giá tối đa" type="range" min={metadata.price?.min || 0} max={priceMax} step={Math.max(10000, Math.round(priceMax / 100))} value={filters.maxPrice || priceMax} onChange={e => change('maxPrice', e.target.value)}/></div>
      <label>Khám phá<select value={filters.mode} onChange={e => change('mode', e.target.value)}><option value="">Tất cả sản phẩm</option><option value="sale">Đang giảm giá</option><option value="newest">Mới nhất (30 ngày)</option><option value="popular">Bán chạy</option><option value="price-asc">Giá thấp đến cao</option><option value="price-desc">Giá cao đến thấp</option></select></label>
    </aside>
    <section><div className="shop-heading"><div><span>KHÁM PHÁ NOVA</span><h1>Tất cả sản phẩm</h1></div><small>{data.total} sản phẩm</small></div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {loading ? <div className="product-grid">{Array.from({ length: 8 }, (_, index) => <div className="product-skeleton" key={index}><div/><span/><span/><i/></div>)}</div> : data.items.length ? <><div className="product-grid">{data.items.map((product, index) => <ProductCard key={product._id || `product-${index}`} product={product}/>)}</div>{data.pages > 1 && <div className="store-pagination"><button disabled={data.page <= 1} onClick={() => setFilters(current => ({ ...current, page: Math.max(1, current.page - 1) }))}>Trước</button><span>Trang {data.page} / {data.pages}</span><button disabled={data.page >= data.pages} onClick={() => setFilters(current => ({ ...current, page: current.page + 1 }))}>Tiếp</button></div></> : <div className="empty-state">Không tìm thấy sản phẩm phù hợp.</div>}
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
  const { login, register, user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name:'', email:'', password:'' });
  const [error, setError] = useState('');
  useEffect(() => {
    if (user) navigate(user.role === 'admin' ? '/admin/dashboard' : '/', { replace: true });
  }, [user, navigate]);
  async function submit(e) {
    e.preventDefault(); setError('');
    try {
      const signedIn = await (mode === 'register' ? register(form.name,form.email,form.password) : login(form.email,form.password));
      navigate(signedIn.role === 'admin' ? '/admin/dashboard' : '/', { replace: true });
    }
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
  const notify = useToast();
  useEffect(()=>{ if(user) api.get('/orders').then(r=>setOrders(r.data)).catch(()=>setOrders([])); },[user]);
  async function requestReturn(order, type) {
    const reason = window.prompt(type === 'return' ? 'Vui lòng nhập lý do đổi/trả hàng (ít nhất 10 ký tự):' : 'Vui lòng nhập lý do yêu cầu hoàn tiền (ít nhất 10 ký tự):');
    if (!reason) return;
    try {
      await api.post(`/orders/${order._id}/returns`, { type, reason });
      notify(type === 'return' ? 'Đã gửi yêu cầu trả hàng.' : 'Đã gửi yêu cầu hoàn tiền.');
      const response = await api.get('/orders');
      setOrders(response.data);
    } catch (error) { notify(error.message || 'Không thể gửi yêu cầu.', 'error'); }
  }
  if (!user) return <Navigate to="/login"/>;
  return <Layout><div className="container account-page"><aside><h2>{user.name}</h2><p>{user.email}</p><button className="secondary-button" onClick={logout}>Đăng xuất</button></aside><section><h1>Đơn hàng của tôi</h1>
    {orders.length ? orders.map(o=><div className="account-order" key={o._id}><div className="account-order-head"><div><b>{o.orderNumber}</b><small>{new Date(o.createdAt).toLocaleDateString('vi-VN')}</small></div><span className={`status ${o.status}`}>{o.status}</span><strong>{formatPrice(o.total)}</strong></div>
      <div className="account-order-items">{o.items.map((item,index)=><span key={`${o._id}-${index}`}>{item.name} × {item.quantity}</span>)}</div>
      {o.returnRequest ? <small className="return-state">Yêu cầu {o.returnRequest.type === 'return' ? 'trả hàng' : 'hoàn tiền'}: {({requested:'đang chờ xử lý',approved:'đã duyệt',rejected:'bị từ chối',refunded:'đã hoàn tiền'})[o.returnRequest.status]}</small> : <div className="account-order-actions">{o.status === 'delivered' && <button className="secondary-button" onClick={()=>requestReturn(o,'return')}>Yêu cầu đổi/trả</button>}{o.status === 'returned' && o.paymentStatus === 'paid' && <button className="secondary-button" onClick={()=>requestReturn(o,'refund')}>Yêu cầu hoàn tiền</button>}</div>}
    </div>) : <div className="empty-state">Bạn chưa có đơn hàng nào.</div>}
  </section></div></Layout>;
}

function WishlistPage() {
  const { favorites } = useFavorites();
  return <Layout><section className="container section wishlist-page">
    <div className="section-heading"><div><span>DANH SÁCH CỦA BẠN</span><h2>Sản phẩm yêu thích</h2></div><span>{favorites.length} sản phẩm</span></div>
    {favorites.length ? <div className="product-grid">{favorites.map(product => <ProductCard key={product._id} product={product}/>)}</div> : <div className="empty-state">Danh sách yêu thích chưa có sản phẩm. <Link to="/shop">Khám phá sản phẩm</Link></div>}
  </section></Layout>;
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
    <Route path="/wishlist" element={<WishlistPage/>}/>
    <Route path="/feedback" element={<FeedbackPage/>}/>
    <Route path="/admin/*" element={<AdminGuard><Suspense fallback={<div className="admin-loading">Đang tải trang quản trị…</div>}><AdminApp/></Suspense></AdminGuard>}/>
    <Route path="*" element={<Navigate to="/"/>}/>
  </Routes>;
}
