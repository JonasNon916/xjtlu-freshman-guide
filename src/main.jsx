import { Component, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './phase-one/design.css';
import { PhaseOneApp } from './phase-one/PhaseOneApp.jsx';

class AppBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="startup">
          <h1>暂时无法打开西浦社区</h1>
          <p>请刷新页面重试，也可直接访问<a href="https://www.xjtlu.edu.cn/zh/current-students">学校学生服务入口</a>。</p>
          <button className="ui-button ui-button--primary" onClick={() => window.location.reload()}>重新加载</button>
        </main>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode><AppBoundary><PhaseOneApp /></AppBoundary></StrictMode>,
);
