document.addEventListener('DOMContentLoaded', () => {
    // Pages sequence configuration
    const pages = ['index.html', 'about.html', 'projects.html', 'contact.html'];
    let lastIndex = getPageIndex(window.location.href);

    // Normalize URL to get index in configuration
    function getPageIndex(url) {
        try {
            const path = new URL(url, window.location.href).pathname;
            let filename = path.split('/').pop() || 'index.html';
            if (filename === '') filename = 'index.html';
            const idx = pages.indexOf(filename);
            return idx === -1 ? 0 : idx;
        } catch(e) {
            return 0;
        }
    }

    // Wrap main in a transition container
    const main = document.querySelector('main');
    let wrapper = document.getElementById('page-transition-wrapper');
    if (main && !wrapper) {
        wrapper = document.createElement('div');
        wrapper.id = 'page-transition-wrapper';
        wrapper.style.position = 'relative';
        wrapper.style.width = '100%';
        main.parentNode.insertBefore(wrapper, main);
        wrapper.appendChild(main);
    }

    // Update active state in nav links
    function updateActiveLinks(url) {
        try {
            const path = new URL(url, window.location.href).pathname;
            const pageName = path.split('/').pop() || 'index.html';
            const navItems = document.querySelectorAll('.nav-links a');
            navItems.forEach(link => {
                const href = link.getAttribute('href');
                if (href === pageName || (pageName === 'index.html' && href === 'index.html')) {
                    link.classList.add('active');
                } else {
                    link.classList.remove('active');
                }
            });
        } catch(e) {}
    }

    // Mobile menu elements
    const menuToggle = document.querySelector('.menu-toggle');
    const navLinks = document.querySelector('.nav-links');

    if (menuToggle && navLinks) {
        menuToggle.addEventListener('click', () => {
            menuToggle.classList.toggle('active');
            navLinks.classList.toggle('active');
            document.body.style.overflow = navLinks.classList.contains('active') ? 'hidden' : '';
        });
    }

    // Set active link on load
    updateActiveLinks(window.location.href);

    // Dynamic Font Changing for the word "Designer"
    let designerInterval = null;
    function startDesignerFontCycling() {
        if (designerInterval) {
            clearInterval(designerInterval);
            designerInterval = null;
        }
        const dynamicDesigner = document.getElementById('dynamic-designer');
        if (dynamicDesigner) {
            const fonts = [
                "'Playfair Display', serif",
                "'Space Mono', monospace",
                "'Syne', sans-serif",
                "'Unbounded', sans-serif",
                "'Caveat', cursive",
                "'Abril Fatface', serif",
                "'Inter', sans-serif"
            ];
            let currentFontIndex = 0;
            
            designerInterval = setInterval(() => {
                currentFontIndex = (currentFontIndex + 1) % fonts.length;
                dynamicDesigner.style.fontFamily = fonts[currentFontIndex];
            }, 1200);
        }
    }
    startDesignerFontCycling();

    let isTransitioning = false;

    // Page transition loader
    async function navigateToPage(url, isPopState = false) {
        if (isTransitioning) return;
        isTransitioning = true;

        try {
            // Start fetching immediately in parallel with fade-out
            const responsePromise = fetch(url);

            const currentWrapper = document.getElementById('page-transition-wrapper') || wrapper;
            const oldMain = currentWrapper.querySelector('main');
            
            if (!oldMain) {
                window.location.href = url;
                isTransitioning = false;
                return;
            }

            // Phase 1: Fade out and slide up the old content
            oldMain.style.transition = 'opacity 0.25s ease-in-out, transform 0.25s ease-in-out';
            oldMain.style.opacity = '0';
            oldMain.style.transform = 'translateY(-15px)';

            // Wait for both fetch and animation to complete
            const [response] = await Promise.all([
                responsePromise,
                new Promise(resolve => setTimeout(resolve, 250))
            ]);

            const html = await response.text();
            const parser = new DOMParser();
            const doc = parser.parseFromString(html, 'text/html');
            
            const newMain = doc.querySelector('main');
            const newTitle = doc.title;
            
            if (!newMain) {
                window.location.href = url;
                isTransitioning = false;
                return;
            }

            // Scroll window to top instantly while content is fully transparent
            window.scrollTo(0, 0);

            // Set up the new content for fade-in & slide up
            newMain.style.opacity = '0';
            newMain.style.transform = 'translateY(15px)';
            newMain.style.transition = 'opacity 0.3s ease-out, transform 0.3s ease-out';

            // Swap content
            currentWrapper.innerHTML = '';
            currentWrapper.appendChild(newMain);

            // Force reflow
            newMain.offsetHeight;

            // Trigger transition to visible
            newMain.style.opacity = '1';
            newMain.style.transform = 'translateY(0)';
            
            // Update URL if not triggered by back/forward
            if (!isPopState) {
                history.pushState({ url }, '', url);
            }
            
            document.title = newTitle;
            updateActiveLinks(url);
            
            // Close mobile menu if active
            if (navLinks && navLinks.classList.contains('active')) {
                navLinks.classList.remove('active');
                if (menuToggle) menuToggle.classList.remove('active');
                document.body.style.overflow = '';
            }
            
            setTimeout(() => {
                // Clean up inline styles once transition is done
                newMain.style.transition = '';
                newMain.style.transform = '';
                newMain.style.opacity = '';
                
                lastIndex = getPageIndex(url);
                startDesignerFontCycling();
                isTransitioning = false;
            }, 300);
            
        } catch (error) {
            console.error('Page transition failed:', error);
            isTransitioning = false;
            window.location.href = url;
        }
    }

    // Intercept internal page link clicks
    document.addEventListener('click', (e) => {
        const link = e.target.closest('a');
        if (!link) return;
        
        const href = link.getAttribute('href');
        if (!href || href.startsWith('#') || href.includes(':') || link.getAttribute('target') === '_blank') return;
        
        // Origin check
        const targetUrl = new URL(href, window.location.href);
        if (targetUrl.origin !== window.location.origin) return;
        
        const targetFile = targetUrl.pathname.split('/').pop() || 'index.html';
        const isKnownPage = pages.includes(targetFile) || targetFile === '';
        if (!isKnownPage) return;
        
        e.preventDefault();
        
        const currentIndex = getPageIndex(window.location.href);
        const targetIndex = getPageIndex(targetUrl.href);
        
        if (currentIndex === targetIndex) return;
        
        navigateToPage(targetUrl.href);
    });

    // Handle back/forward buttons
    window.addEventListener('popstate', (e) => {
        const targetUrl = window.location.href;
        const currentIndex = lastIndex;
        const targetIndex = getPageIndex(targetUrl);
        
        if (currentIndex === targetIndex) return;
        
        navigateToPage(targetUrl, true);
    });

    // Page fade-in on initial load
    if (main) {
        main.classList.add('fade-in');
    }

    // Custom Interactive Magnetic Blend Cursor
    const cursorDot = document.createElement('div');
    cursorDot.className = 'cursor-dot';
    const cursorRing = document.createElement('div');
    cursorRing.className = 'cursor-ring';
    document.body.appendChild(cursorDot);
    document.body.appendChild(cursorRing);

    let mouseX = 0;
    let mouseY = 0;
    let dotX = 0;
    let dotY = 0;
    let ringX = 0;
    let ringY = 0;
    let hasMoved = false;

    window.addEventListener('mousemove', (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        
        if (!hasMoved) {
            dotX = mouseX;
            dotY = mouseY;
            ringX = mouseX;
            ringY = mouseY;
            hasMoved = true;
        }

        if (!cursorDot.classList.contains('active')) {
            cursorDot.classList.add('active');
            cursorRing.classList.add('active');
        }
    });

    document.addEventListener('mouseleave', () => {
        cursorDot.classList.remove('active');
        cursorRing.classList.remove('active');
        hasMoved = false;
    });

    function updateCursorPosition() {
        if (hasMoved) {
            // Inner dot tracks quickly
            dotX += (mouseX - dotX) * 0.3;
            dotY += (mouseY - dotY) * 0.3;
            cursorDot.style.transform = `translate3d(${dotX}px, ${dotY}px, 0) translate(-50%, -50%)`;

            // Outer ring has a smooth trailing lag
            ringX += (mouseX - ringX) * 0.15;
            ringY += (mouseY - ringY) * 0.15;
            cursorRing.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
        }
        requestAnimationFrame(updateCursorPosition);
    }
    updateCursorPosition();

    // Event delegation for interactive hover states
    document.addEventListener('mouseover', (e) => {
        const target = e.target.closest('a, button, .project-card, .menu-toggle, [role="button"]');
        if (target) {
            cursorDot.classList.add('hovered');
            cursorRing.classList.add('hovered');
        }

        const inputTarget = e.target.closest('input, textarea, select');
        if (inputTarget) {
            cursorDot.classList.add('hidden-state');
            cursorRing.classList.add('hidden-state');
        }
    });

    document.addEventListener('mouseout', (e) => {
        const target = e.target.closest('a, button, .project-card, .menu-toggle, [role="button"]');
        if (target) {
            const related = e.relatedTarget;
            if (!related || !related.closest('a, button, .project-card, .menu-toggle, [role="button"]')) {
                cursorDot.classList.remove('hovered');
                cursorRing.classList.remove('hovered');
            }
        }

        const inputTarget = e.target.closest('input, textarea, select');
        if (inputTarget) {
            const related = e.relatedTarget;
            if (!related || !related.closest('input, textarea, select')) {
                cursorDot.classList.remove('hidden-state');
                cursorRing.classList.remove('hidden-state');
            }
        }
    });
});
