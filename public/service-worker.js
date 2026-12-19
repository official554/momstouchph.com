self.addEventListener('install', event => {
    event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
    event.waitUntil(self.clients.claim());
});

function storePendingOtp(data) {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('moms-touch-otp', 1);
        request.onupgradeneeded = () => {
            if (!request.result.objectStoreNames.contains('pending')) {
                request.result.createObjectStore('pending');
            }
        };
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error('OTP storage blocked'));
        request.onsuccess = () => {
            const db = request.result;
            const transaction = db.transaction('pending', 'readwrite');
            transaction.objectStore('pending').put(data, 'latest');
            transaction.oncomplete = () => { db.close(); resolve(); };
            transaction.onerror = () => { db.close(); reject(transaction.error); };
        };
    });
}

async function broadcastOtpToClients(data) {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    clients.forEach(client => client.postMessage({
        type: 'moms-touch-otp',
        otp: data.otp,
        challengeId: data.challengeId,
    }));

    if (typeof BroadcastChannel === 'function') {
        const channel = new BroadcastChannel('moms-touch-otp-push');
        channel.postMessage(data);
        channel.close();
    }
}

self.addEventListener('push', event => {
    if (!event.data) {
        return;
    }

    const notification = event.data.json();
    const otpData = notification.otp_challenge_id && /^\d{6}$/.test(notification.otp || '')
        ? { challengeId: notification.otp_challenge_id, otp: notification.otp }
        : null;

    if (otpData) {
        event.waitUntil(Promise.all([
            storePendingOtp(otpData).catch(() => undefined),
            broadcastOtpToClients(otpData).catch(() => undefined),
        ]));
    }

    event.waitUntil(self.registration.showNotification(notification.title, {
        body: notification.body,
        icon: '/assets/home-screen-icon-512.png',
        data: {
            url: otpData
                ? `/login?otp_auto=1&challenge_id=${encodeURIComponent(otpData.challengeId)}`
                : notification.url,
        },
    }).then(async () => {
        if (typeof self.navigator.setAppBadge !== 'function') {
            return;
        }

        try {
            if (Number.isSafeInteger(notification.count) && notification.count > 0) {
                await self.navigator.setAppBadge(notification.count);
            } else if (typeof self.navigator.clearAppBadge === 'function') {
                await self.navigator.clearAppBadge();
            }
        } catch (error) {
            console.warn('Home screen badge could not be updated.', error);
        }
    }));
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    const target = new URL((event.notification.data && event.notification.data.url) || '/wallet', self.location.origin);
    if (target.origin !== self.location.origin) {
        return;
    }

    event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
        for (const client of windowClients) {
            if (new URL(client.url).origin === self.location.origin) {
                return client.navigate(target.href).then(() => client.focus());
            }
        }

        return clients.openWindow(target.href);
    }));
});
