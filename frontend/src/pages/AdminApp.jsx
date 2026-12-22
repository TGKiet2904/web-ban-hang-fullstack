import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowDownToLine, ArrowLeft, Boxes, ChevronLeft, ChevronRight, LayoutDashboard, MessageSquare, Package, Search, ShoppingBag, Users } from 'lucide-react';
import { api } from '../services/api';
import '../admin.css';

const money = value => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0);
const statuses = {
  pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', processing: 'Đang xử lý',
  shipping: 'Đang giao', delivered: 'Hoàn thành', cancelled: 'Đã hủy',
  returned: 'Đã trả hàng', refunded: 'Đã hoàn tiền'
};
const feedbackStatuses = { new: 'Mới', in_progress: 'Đang xử lý', responded: 'Đã phản hồi' };

function AdminLayout({ children }) {
  const { pathname } = useLocation();
  const nav = [
    ['/admin', 'Tổng quan', LayoutDashboard],
    ['/admin/products', 'Sản phẩm', Package],
    ['/admin/orders', 'Đơn hàng', ShoppingBag],
    ['/admin/users', 'Người dùng', Users],
    ['/admin/feedback', 'Phản hồi / Liên hệ', MessageSquare]
  ];
  return <div className="admin-shell">
    <aside className="admin-sidebar">
      <Link to="/admin" className="brand"><span>NOVA</span><b>ADMIN</b></Link>
      <div className="admin-nav">{nav.map(([to, label, Icon]) => <Link key={to} to={to} className={pathname === to ? 'active' : ''}><Icon size={18}/><span>{label}</span></Link>)}</div>
      <Link className="admin-back" to="/"><ArrowLeft size={17}/> Quay về trang bán hàng</Link>
    </aside>
    <main className="admin-content">{children}</main>
  </div>;
}

function Notice({ error, success }) {
  if (!error && !success) return null;
  return <div className={`admin-notice ${error ? 'error' : 'success'}`} role="status">{error || success}</div>;
}

function useAdminData(url, params) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const query = useMemo(() => new URLSearchParams(Object.entries(params || {}).filter(([, value]) => value !== undefined && value !== '')), [JSON.stringify(params)]);
  const reload = () => {
    setLoading(true);
    setError('');
    api.get(`${url}${query.toString() ? `?${query}` : ''}`).then(response => setData(response.data))
      .catch(reason => setError(reason.message || 'Không thể tải dữ liệu.'))
      .finally(() => setLoading(false));
  };
  useEffect(reload, [url, query.toString()]);
  return { data, loading, error, reload };
}

function AdminOverview() {
  const [range, setRange] = useState('30d');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const { data, loading, error } = useAdminData('/admin/overview', { range });
  async function exportCsv() {
    setExporting(true);
    setExportError('');
    try {
      const { data: file } = await api.get('/admin/orders/export.csv', { params: { range }, responseType: 'blob' });
      const url = URL.createObjectURL(file);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'nova-shop-orders.csv';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (reason) { setExportError(reason.message || 'Không xuất được báo cáo.'); }
    finally { setExporting(false); }
  }
  return <section>
    <div className="admin-page-heading"><div><span className="admin-eyebrow">BÁO CÁO</span><h1>Tổng quan</h1></div>
      <div className="admin-toolbar"><select aria-label="Khoảng thời gian" value={range} onChange={event => setRange(event.target.value)}><option value="7d">7 ngày</option><option value="30d">30 ngày</option><option value="all">Tất cả</option></select><button className="admin-button" onClick={exportCsv} disabled={exporting}><ArrowDownToLine size={16}/>{exporting ? 'Đang xuất…' : 'Xuất CSV'}</button></div>
    </div>
    <Notice error={error || exportError}/>
    {loading ? <div className="admin-loading">Đang tải báo cáo…</div> : data && <>
      <div className="admin-kpis">
        <Kpi label="Tổng doanh thu" value={money(data.revenue)} icon={Boxes}/>
        <Kpi label="Tổng đơn hàng" value={data.orders} icon={ShoppingBag}/>
        <Kpi label="Người dùng" value={data.users} icon={Users}/>
        <Kpi label="Phản hồi cần xử lý" value={data.pendingFeedback} icon={MessageSquare}/>
      </div>
      <div className="admin-dashboard-grid">
        <section className="admin-card admin-chart-card"><div className="admin-card-heading"><div><h2>Doanh thu & đơn hàng</h2><p>Đơn đã hoàn thành hoặc thanh toán</p></div></div>
          {data.chart.length ? <div className="admin-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.chart}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="_id" tick={{fontSize:11}}/><YAxis yAxisId="revenue" tickFormatter={value => `${Math.round(value / 1000)}k`} tick={{fontSize:11}}/><YAxis yAxisId="orders" orientation="right" allowDecimals={false} tick={{fontSize:11}}/><Tooltip formatter={(value, name) => [name === 'revenue' ? money(value) : value, name === 'revenue' ? 'Doanh thu' : 'Đơn hàng']}/><Bar yAxisId="revenue" dataKey="revenue" fill="#c69a3c" radius={[4,4,0,0]}/><Bar yAxisId="orders" dataKey="orders" fill="#34445a" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div> : <div className="admin-empty">Chưa có dữ liệu trong khoảng thời gian này.</div>}
        </section>
        <section className="admin-card"><div className="admin-card-heading"><h2>Sản phẩm bán chạy</h2></div>
          {data.topProducts.length ? data.topProducts.map((item, index) => <div className="admin-rank" key={item._id}><span>{index + 1}</span><div><b>{item.name}</b><small>{item.quantity} sản phẩm</small></div><strong>{money(item.revenue)}</strong></div>) : <div className="admin-empty">Chưa có sản phẩm bán ra.</div>}
        </section>
        <section className="admin-card admin-wide"><div className="admin-card-heading"><h2>Đơn hàng mới nhất</h2><Link to="/admin/orders">Xem tất cả <ChevronRight size={16}/></Link></div>
          {data.recent.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Ngày đặt</th><th>Trạng thái</th><th>Tổng tiền</th></tr></thead><tbody>{data.recent.map(order => <tr key={order._id}><td>{order.orderNumber}</td><td>{order.user?.name || '—'}</td><td>{new Date(order.createdAt).toLocaleDateString('vi-VN')}</td><td><span className={`admin-status ${order.status}`}>{statuses[order.status] || order.status}</span></td><td>{money(order.total)}</td></tr>)}</tbody></table></div> : <div className="admin-empty">Chưa có đơn hàng.</div>}
        </section>
      </div>
    </>}
  </section>;
}

function Kpi({ label, value, icon: Icon }) {
  return <div className="admin-kpi"><div className="admin-kpi-icon"><Icon size={19}/></div><div><span>{label}</span><strong>{value}</strong></div></div>;
}

function Pagination({ data, onPage }) {
  if (!data || data.pages <= 1) return null;
  return <div className="admin-pagination"><span>{data.total} kết quả · Trang {data.page}/{data.pages}</span><div><button disabled={data.page <= 1} onClick={() => onPage(data.page - 1)} aria-label="Trang trước"><ChevronLeft size={18}/></button><button disabled={data.page >= data.pages} onClick={() => onPage(data.page + 1)} aria-label="Trang sau"><ChevronRight size={18}/></button></div></div>;
}

function AdminOrders() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState({ error: '', success: '' });
  const { data, loading, error, reload } = useAdminData('/admin/orders', { page, limit: 10, status, search });
  async function openOrder(order) {
    setSelected(order._id);
    setDetail(null);
    try { setDetail((await api.get(`/admin/orders/${order._id}`)).data); }
    catch (reason) { setNotice({ error: reason.message || 'Không tải được chi tiết đơn.', success: '' }); }
  }
  async function updateStatus(nextStatus) {
    try {
      await api.patch(`/admin/orders/${detail._id}/status`, { status: nextStatus, note });
      setNote('');
      setNotice({ error: '', success: 'Đã cập nhật trạng thái đơn hàng.' });
      await openOrder({ _id: detail._id });
      reload();
    } catch (reason) { setNotice({ error: reason.message || 'Không cập nhật được đơn hàng.', success: '' }); }
  }
  const transitions = { pending: ['confirmed', 'cancelled'], confirmed: ['processing', 'cancelled'], processing: ['shipping', 'cancelled'], shipping: ['delivered'], delivered: ['returned'], returned: ['refunded'] };
  return <section>
    <div className="admin-page-heading"><div><span className="admin-eyebrow">QUẢN LÝ</span><h1>Đơn hàng</h1></div></div>
    <Notice error={error || notice.error} success={notice.success}/>
    <div className="admin-card">
      <div className="admin-filters"><label className="admin-search"><Search size={17}/><input placeholder="Tìm mã đơn, tên hoặc email" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }}/></label><select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="all">Mọi trạng thái</option>{Object.entries(statuses).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></div>
      {loading ? <div className="admin-loading">Đang tải đơn hàng…</div> : data?.items.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Ngày đặt</th><th>Trạng thái</th><th>Tổng tiền</th><th></th></tr></thead><tbody>{data.items.map(order => <tr key={order._id}><td>{order.orderNumber}</td><td>{order.user?.name}<small>{order.user?.email}</small></td><td>{new Date(order.createdAt).toLocaleDateString('vi-VN')}</td><td><span className={`admin-status ${order.status}`}>{statuses[order.status] || order.status}</span></td><td>{money(order.total)}</td><td><button className="admin-link-button" onClick={() => openOrder(order)}>Chi tiết</button></td></tr>)}</tbody></table></div> : <div className="admin-empty">Không có đơn hàng phù hợp.</div>}
      <Pagination data={data} onPage={setPage}/>
    </div>
    {selected && <div className="admin-modal-backdrop" onClick={() => { setSelected(null); setDetail(null); }}><div className="admin-modal" onClick={event => event.stopPropagation()}>
      <div className="admin-modal-heading"><div><span className="admin-eyebrow">CHI TIẾT ĐƠN</span><h2>{detail?.orderNumber || 'Đang tải…'}</h2></div><button className="admin-close" onClick={() => { setSelected(null); setDetail(null); }}>×</button></div>
      {detail && <>
        <div className="admin-detail-grid"><div><b>Khách hàng</b><span>{detail.user?.name} · {detail.user?.email}</span></div><div><b>Địa chỉ giao hàng</b><span>{[detail.shippingAddress?.fullName, detail.shippingAddress?.phone, detail.shippingAddress?.line1, detail.shippingAddress?.ward, detail.shippingAddress?.district, detail.shippingAddress?.city].filter(Boolean).join(', ') || '—'}</span></div></div>
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Sản phẩm</th><th>SL</th><th>Giá tại thời điểm đặt</th><th>Tạm tính</th></tr></thead><tbody>{detail.items.map((item, index) => <tr key={`${item.product}-${index}`}><td>{item.name}</td><td>{item.quantity}</td><td>{money(item.price)}</td><td>{money(item.price * item.quantity)}</td></tr>)}</tbody></table></div>
        <div className="admin-order-total"><span>Tạm tính {money(detail.subtotal)} · Giảm {money(detail.discount)} · Phí ship {money(detail.shippingFee)}</span><strong>{money(detail.total)}</strong></div>
        <div className="admin-status-history"><b>Lịch sử / ghi chú đơn hàng</b>{detail.statusHistory?.map((event, index) => <p key={index}>{new Date(event.at).toLocaleString('vi-VN')} · {statuses[event.status] || event.status}{event.note ? ` — ${event.note}` : ''}</p>)}</div>
        {(transitions[detail.status] || []).length > 0 && <div className="admin-order-actions"><input value={note} onChange={event => setNote(event.target.value)} placeholder="Ghi chú thay đổi (không bắt buộc)"/>{transitions[detail.status].map(nextStatus => <button key={nextStatus} className={`admin-button ${nextStatus === 'cancelled' ? 'danger' : ''}`} onClick={() => updateStatus(nextStatus)}>{statuses[nextStatus]}</button>)}</div>}
      </>}
    </div></div>}
  </section>;
}

function AdminUsers() {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');
  const [state, setState] = useState('all');
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState({ error: '', success: '' });
  const { data, loading, error, reload } = useAdminData('/admin/users', { page, limit: 10, search, role, state });
  async function update(user, fields) {
    try {
      await api.patch(`/admin/users/${user._id}`, fields);
      setNotice({ error: '', success: `Đã cập nhật tài khoản ${user.email}.` });
      reload();
    } catch (reason) { setNotice({ error: reason.message || 'Không cập nhật được người dùng.', success: '' }); }
  }
  return <section><div className="admin-page-heading"><div><span className="admin-eyebrow">TÀI KHOẢN</span><h1>Người dùng</h1></div></div>
    <Notice error={error || notice.error} success={notice.success}/>
    <div className="admin-card"><div className="admin-filters"><label className="admin-search"><Search size={17}/><input placeholder="Tìm theo tên hoặc email" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }}/></label><select value={role} onChange={event => { setRole(event.target.value); setPage(1); }}><option value="all">Mọi vai trò</option><option value="customer">Khách hàng</option><option value="admin">Admin</option></select><select value={state} onChange={event => { setState(event.target.value); setPage(1); }}><option value="all">Mọi trạng thái</option><option value="active">Đang hoạt động</option><option value="blocked">Đã khóa</option></select></div>
      {loading ? <div className="admin-loading">Đang tải người dùng…</div> : data?.items.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Người dùng</th><th>Vai trò</th><th>Đơn hoàn thành/đã trả tiền</th><th>Tổng chi tiêu</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{data.items.map(user => <tr key={user._id}><td>{user.name}<small>{user.email}</small></td><td><select value={user.role} onChange={event => update(user, { role: event.target.value })}><option value="customer">Khách hàng</option><option value="admin">Admin</option></select></td><td>{user.orderCount}</td><td>{money(user.totalSpent)}</td><td><span className={`admin-status ${user.blocked ? 'cancelled' : 'delivered'}`}>{user.blocked ? 'Đã khóa' : 'Hoạt động'}</span></td><td><button className="admin-link-button" onClick={() => update(user, { blocked: !user.blocked })}>{user.blocked ? 'Mở khóa' : 'Khóa tài khoản'}</button></td></tr>)}</tbody></table></div> : <div className="admin-empty">Không tìm thấy người dùng.</div>}
      <Pagination data={data} onPage={setPage}/>
    </div>
  </section>;
}

function AdminFeedback() {
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [drafts, setDrafts] = useState({});
  const [notice, setNotice] = useState({ error: '', success: '' });
  const { data, loading, error, reload } = useAdminData('/admin/feedback', { status, page, limit: 10 });
  async function save(item, fields) {
    try {
      await api.patch(`/admin/feedback/${item._id}`, fields);
      setNotice({ error: '', success: 'Đã cập nhật phản hồi.' });
      reload();
    } catch (reason) { setNotice({ error: reason.message || 'Không lưu được phản hồi.', success: '' }); }
  }
  return <section><div className="admin-page-heading"><div><span className="admin-eyebrow">CHĂM SÓC KHÁCH HÀNG</span><h1>Phản hồi / Liên hệ</h1></div><select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="all">Mọi trạng thái</option>{Object.entries(feedbackStatuses).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></div>
    <Notice error={error || notice.error} success={notice.success}/>
    {loading ? <div className="admin-loading">Đang tải phản hồi…</div> : data?.items.length ? <div className="admin-feedback-list">{data.items.map(item => <article className="admin-card admin-feedback-card" key={item._id}>
      <div className="admin-feedback-head"><div><span className={`admin-status ${item.status}`}>{feedbackStatuses[item.status]}</span><h2>{item.subject}</h2><p>{item.name} · <a href={`mailto:${item.email}`}>{item.email}</a> · {new Date(item.createdAt).toLocaleString('vi-VN')}</p></div><select value={item.status} onChange={event => save(item, { status: event.target.value })}>{Object.entries(feedbackStatuses).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></div>
      <p className="admin-feedback-message">{item.message}</p><label className="admin-note-field">Ghi chú / phản hồi nội bộ<textarea rows="3" value={drafts[item._id] ?? item.adminNote ?? ''} onChange={event => setDrafts({ ...drafts, [item._id]: event.target.value })}/></label><button className="admin-button" onClick={() => save(item, { adminNote: drafts[item._id] ?? item.adminNote ?? '' })}>Lưu ghi chú</button>
    </article>)}</div> : <div className="admin-card admin-empty">Chưa có phản hồi nào.</div>}
    <Pagination data={data} onPage={setPage}/>
  </section>;
}

function AdminProducts() {
  const emptyForm = { name: '', slug: '', brand: '', category: '', price: '', compareAtPrice: '', stock: '0', image: '', description: '' };
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState({ error: '', success: '' });
  const { data, loading, error, reload } = useAdminData('/admin/products', { page, limit: 10, search });
  const categories = useAdminData('/admin/categories', {});
  function edit(product) {
    setEditing(product._id);
    setForm({ name: product.name, slug: product.slug, brand: product.brand || '', category: product.category?._id || '', price: String(product.price), compareAtPrice: product.compareAtPrice ? String(product.compareAtPrice) : '', stock: String(product.stock), image: product.images?.[0] || '', description: product.description || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function reset() { setForm(emptyForm); setEditing(null); }
  async function submit(event) {
    event.preventDefault();
    const body = { name: form.name, slug: form.slug, brand: form.brand, category: form.category || undefined, description: form.description, images: form.image ? [form.image] : [], price: Number(form.price), compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : undefined, stock: Number(form.stock) };
    try {
      if (editing) await api.patch(`/admin/products/${editing}`, body);
      else await api.post('/admin/products', body);
      setNotice({ error: '', success: editing ? 'Đã cập nhật sản phẩm.' : 'Đã tạo sản phẩm.' });
      reset();
      reload();
    } catch (reason) { setNotice({ error: reason.message || 'Không lưu được sản phẩm.', success: '' }); }
  }
  async function hide(product) {
    if (!window.confirm(`Ẩn sản phẩm "${product.name}" khỏi cửa hàng?`)) return;
    try { await api.delete(`/admin/products/${product._id}`); setNotice({ error: '', success: 'Đã ẩn sản phẩm.' }); reload(); }
    catch (reason) { setNotice({ error: reason.message || 'Không ẩn được sản phẩm.', success: '' }); }
  }
  async function show(product) {
    try { await api.patch(`/admin/products/${product._id}`, { active: true }); setNotice({ error: '', success: 'Đã hiển thị lại sản phẩm.' }); reload(); }
    catch (reason) { setNotice({ error: reason.message || 'Không hiển thị được sản phẩm.', success: '' }); }
  }
  return <section><div className="admin-page-heading"><div><span className="admin-eyebrow">DANH MỤC CỬA HÀNG</span><h1>Sản phẩm</h1></div></div>
    <Notice error={error || categories.error || notice.error} success={notice.success}/>
    <form className="admin-card admin-product-form" onSubmit={submit}><div className="admin-card-heading"><h2>{editing ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm'}</h2>{editing && <button className="admin-link-button" type="button" onClick={reset}>Hủy sửa</button>}</div>
      <div className="admin-product-form-grid"><label>Tên sản phẩm<input required minLength="2" value={form.name} onChange={event => setForm({ ...form, name: event.target.value })}/></label><label>Slug (chữ thường, dấu gạch ngang)<input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={form.slug} onChange={event => setForm({ ...form, slug: event.target.value })}/></label><label>Thương hiệu<input value={form.brand} onChange={event => setForm({ ...form, brand: event.target.value })}/></label><label>Danh mục<select value={form.category} onChange={event => setForm({ ...form, category: event.target.value })}><option value="">Không chọn</option>{(categories.data || []).map(category => <option key={category._id} value={category._id}>{category.name}</option>)}</select></label><label>Giá bán (VND)<input required type="number" min="0" value={form.price} onChange={event => setForm({ ...form, price: event.target.value })}/></label><label>Giá niêm yết (VND)<input type="number" min="0" value={form.compareAtPrice} onChange={event => setForm({ ...form, compareAtPrice: event.target.value })}/></label><label>Tồn kho<input required type="number" min="0" step="1" value={form.stock} onChange={event => setForm({ ...form, stock: event.target.value })}/></label><label>URL ảnh<input type="url" value={form.image} onChange={event => setForm({ ...form, image: event.target.value })}/></label><label className="admin-product-description">Mô tả<textarea rows="3" value={form.description} onChange={event => setForm({ ...form, description: event.target.value })}/></label></div>
      <button className="admin-button" type="submit">{editing ? 'Lưu thay đổi' : 'Tạo sản phẩm'}</button>
    </form>
    <div className="admin-card"><div className="admin-filters"><label className="admin-search"><Search size={17}/><input placeholder="Tìm sản phẩm" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }}/></label></div>
      {loading ? <div className="admin-loading">Đang tải sản phẩm…</div> : data?.items.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Sản phẩm</th><th>Giá</th><th>Tồn kho</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{data.items.map(product => <tr key={product._id}><td>{product.name}<small>{product.slug}</small></td><td>{money(product.price)}</td><td>{product.stock}</td><td><span className={`admin-status ${product.active ? 'delivered' : 'cancelled'}`}>{product.active ? 'Đang bán' : 'Đã ẩn'}</span></td><td><button className="admin-link-button" onClick={() => edit(product)}>Sửa</button>{product.active ? <button className="admin-link-button danger-text" onClick={() => hide(product)}>Ẩn</button> : <button className="admin-link-button" onClick={() => show(product)}>Hiện</button>}</td></tr>)}</tbody></table></div> : <div className="admin-empty">Chưa có sản phẩm.</div>}
      <Pagination data={data} onPage={setPage}/>
    </div>
  </section>;
}

export function AdminApp() {
  const { pathname } = useLocation();
  let page;
  if (pathname === '/admin' || pathname === '/admin/') page = <AdminOverview/>;
  else if (pathname === '/admin/orders') page = <AdminOrders/>;
  else if (pathname === '/admin/users') page = <AdminUsers/>;
  else if (pathname === '/admin/feedback') page = <AdminFeedback/>;
  else if (pathname === '/admin/products') page = <AdminProducts/>;
  else page = <div className="admin-card admin-empty">Không tìm thấy mục quản trị.</div>;
  return <AdminLayout>{page}</AdminLayout>;
}
