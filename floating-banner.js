// フローティングバナー制御

document.addEventListener('DOMContentLoaded', () => {
    const floatingBanner = document.getElementById('floating-banner');
    const closeBtn = floatingBanner.querySelector('.floating-banner-close');

    // セッション変数でバナーの表示状態を管理（ページ再読み込みで再表示）
    let bannerClosed = false;

    // 初期表示制御: ページロード後2秒待ってから表示
    floatingBanner.classList.add('hidden');
    floatingBanner.style.display = 'none';
    setTimeout(() => {
        if (!bannerClosed) {
            floatingBanner.classList.remove('hidden');
            floatingBanner.style.display = 'block';
        }
    }, 2000);

    // 閉じるボタンのクリックイベント
    closeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();

        // フェードアウトアニメーション
        floatingBanner.style.animation = 'slideOut 0.3s ease-out';

        setTimeout(() => {
            floatingBanner.classList.add('hidden');
            floatingBanner.style.display = 'none';
            bannerClosed = true;
        }, 300);
    });

    // スクロール時の動作（オプション：スクロール量に応じて表示/非表示）
    let lastScrollTop = 0;
    let scrollTimeout;

    window.addEventListener('scroll', () => {
        // スクロール中は少し透明に
        if (!floatingBanner.classList.contains('hidden')) {
            floatingBanner.style.opacity = '0.7';

            clearTimeout(scrollTimeout);
            scrollTimeout = setTimeout(() => {
                floatingBanner.style.opacity = '1';
            }, 150);
        }
    });
});

// スライドアウトアニメーション用のCSSを動的に追加
const style = document.createElement('style');
style.textContent = `
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);
