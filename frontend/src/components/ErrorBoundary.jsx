import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Application render error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return <main className="crash-fallback">
        <div>
          <span className="eyebrow">NOVA SHOP</span>
          <h1>Trang này gặp sự cố</h1>
          <p>Đã xảy ra lỗi khi hiển thị nội dung. Bạn có thể tải lại trang hoặc quay về cửa hàng.</p>
          <div className="crash-actions">
            <button className="primary-button" onClick={() => window.location.reload()}>Tải lại trang</button>
            <a href="/" className="secondary-button">Về trang chủ</a>
          </div>
        </div>
      </main>;
    }
    return this.props.children;
  }
}
