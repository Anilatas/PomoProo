let timerId = null;
let timeLeft = 0;
let endTime = null;

self.onmessage = function(e) {
    if (e.data.action === 'start') {
        timeLeft = e.data.time;
        endTime = e.data.endTime || (Date.now() + timeLeft * 1000);
        if (timerId !== null) clearInterval(timerId);
        timerId = setInterval(() => {
            const now = Date.now();
            timeLeft = Math.max(0, Math.ceil((endTime - now) / 1000));
            if (timeLeft <= 0) {
                clearInterval(timerId);
                timerId = null;
                endTime = null;
                self.postMessage({ action: 'expired' });
            } else {
                self.postMessage({ action: 'tick', timeLeft: timeLeft });
            }
        }, 1000);
    } else if (e.data.action === 'stop') {
        clearInterval(timerId);
        timerId = null;
        endTime = null;
    } else if (e.data.action === 'addTime') {
        if (endTime !== null) {
            endTime += e.data.amount;
            timeLeft = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
        }
    }
};
