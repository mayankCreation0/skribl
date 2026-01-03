// Custom Service Worker for skribl PWA
// This file is imported by the Workbox-generated service worker

// Listen for SKIP_WAITING message from the client
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    console.log('⏭️ Skipping waiting and activating new service worker');
    self.skipWaiting();
  }
});

// Take control immediately after activation
self.addEventListener('activate', (event) => {
  console.log('✅ Service Worker activated');
  event.waitUntil(
    (async () => {
      // Clean up old caches
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => !name.startsWith('workbox-'))
          .map((name) => caches.delete(name))
      );
      
      // Take control of all clients immediately
      await self.clients.claim();
      
      // Notify all clients about the update
      const clients = await self.clients.matchAll({ type: 'window' });
      clients.forEach((client) => {
        client.postMessage({
          type: 'SW_UPDATED',
          message: 'Service Worker updated successfully',
        });
      });
    })()
  );
});

// Handle fetch events for offline support
self.addEventListener('fetch', (event) => {
  // Let Workbox handle the caching strategies
  // This is just for custom logic if needed
  
  // Skip cross-origin requests
  if (!event.request.url.startsWith(self.location.origin)) {
    return;
  }
  
  // Skip socket.io requests (real-time connections)
  if (event.request.url.includes('socket.io')) {
    return;
  }
});

// Background sync for offline actions (future enhancement)
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-game-actions') {
    console.log('🔄 Syncing game actions...');
    // Handle syncing queued game actions when back online
    // This can be implemented later for drawing/chat messages
  }
});

// Push notification handler (future enhancement)
self.addEventListener('push', (event) => {
  if (event.data) {
    const data = event.data.json();
    console.log('📬 Push notification received:', data);
    
    const options = {
      body: data.body || 'New notification from skribl',
      icon: '/logo.png',
      badge: '/logo.png',
      vibrate: [200, 100, 200],
      data: data.data || {},
      actions: data.actions || [],
    };
    
    event.waitUntil(
      self.registration.showNotification(data.title || 'skribl', options)
    );
  }
});

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
  console.log('🔔 Notification clicked:', event.notification.tag);
  event.notification.close();
  
  // Open the app or focus existing window
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // Focus existing window if available
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && 'focus' in client) {
            return client.focus();
          }
        }
        // Open new window if no existing window
        if (clients.openWindow) {
          return clients.openWindow('/');
        }
      })
  );
});

console.log('🚀 Custom Service Worker loaded');

