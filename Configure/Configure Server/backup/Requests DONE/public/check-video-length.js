// Temporary utility to probe and display durations of videos in /utility/videos
// Open check-video-length.html to run this in the browser.

(function () {
	function probeVideoDuration(videoUrl) {
		return new Promise((resolve, reject) => {
			const video = document.createElement('video');
			video.preload = 'metadata';
			video.muted = true; // avoid autoplay issues
			video.style.display = 'none';
			video.addEventListener('loadedmetadata', () => {
				// Some browsers require revoking object URLs; not needed for normal URLs
				resolve({
					url: videoUrl,
					durationSeconds: video.duration,
					width: video.videoWidth,
					height: video.videoHeight
				});
			}, { once: true });
			video.addEventListener('error', () => {
				reject(new Error('Failed to load metadata for ' + videoUrl));
			}, { once: true });
			video.src = videoUrl + (videoUrl.includes('?') ? '&' : '?') + 't=' + Date.now(); // bypass cache
			document.body.appendChild(video);
		});
	}

	function formatDuration(seconds) {
		if (!isFinite(seconds)) return 'Unknown';
		const total = Math.floor(seconds);
		const hrs = Math.floor(total / 3600);
		const mins = Math.floor((total % 3600) / 60);
		const secs = total % 60;
		const pad = n => String(n).padStart(2, '0');
		return (hrs > 0 ? hrs + ':' : '') + pad(mins) + ':' + pad(secs);
	}

	function renderResult(container, info) {
		const row = document.createElement('div');
		row.className = 'result-row';
		row.textContent = info.url + ' — Duration: ' + formatDuration(info.durationSeconds) + ' (' + info.durationSeconds.toFixed(2) + 's), Size: ' + info.width + 'x' + info.height;
		container.appendChild(row);
		console.log('Video info:', info);
	}

	document.addEventListener('DOMContentLoaded', async function () {
		const targets = [
			'/utility/videos/DelPa.mp4',
			'/utility/videos/sakurasou-op.mp4'
		];

		const container = document.getElementById('video-duration-results') || (function () {
			const c = document.createElement('div');
			c.id = 'video-duration-results';
			c.style.fontFamily = 'ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica, Arial';
			c.style.fontSize = '14px';
			c.style.padding = '1rem';
			c.style.maxWidth = '60rem';
			c.style.margin = '1rem auto';
			c.innerHTML = '<h2 style="margin:0 0 0.5rem 0;">Video duration probe</h2>';
			document.body.appendChild(c);
			return c;
		})();

		for (const url of targets) {
			try {
				const info = await probeVideoDuration(url);
				renderResult(container, info);
			} catch (err) {
				const row = document.createElement('div');
				row.className = 'result-row error';
				row.style.color = '#b91c1c';
				row.textContent = url + ' — Error: ' + err.message;
				container.appendChild(row);
				console.error(err);
			}
		}
	});
})();


