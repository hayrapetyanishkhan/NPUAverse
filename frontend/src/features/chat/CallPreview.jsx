import './CallPreview.css'

export function CallPreview({
  isVideoCall,
  callRecipient,
  endCall,
  callStatus,
  callElapsed,
  isCameraOff,
  profilePhoto,
  isMicMuted,
  setIsMicMuted,
  setIsCameraOff,
  isSpeakerOn,
  setIsSpeakerOn,
  startPreview,
}) {
  return (
    <div className={`call-page ${isVideoCall ? 'video-call-page' : 'audio-call-page'}`}>
      <div className="call-container">
        {/* Header with back button */}
        <div className="call-header">
          <button className="call-back-btn" onClick={endCall} aria-label="Back to messages">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path
                d="M19 12H5M5 12L12 19M5 12L12 5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <div className="call-header-info">
            <span className="call-type-label">
              {isVideoCall ? 'Video call preview' : 'Audio call preview'}
            </span>
            {callRecipient && <span className="call-recipient-name">{callRecipient.name}</span>}
          </div>
        </div>

        <div className="call-demo-banner" role="status">
          Demo preview · No audio or video is transmitted
        </div>

        {/* Main call interface */}
        <div className="call-main">
          {/* Video preview for video call */}
          {isVideoCall && (
            <div className="call-video-container">
              <div className="call-video-main">
                {callRecipient && (
                  <div className="call-video-preview">
                    <div className="call-video-avatar-large">
                      {callRecipient.avatar === '#00357A' ||
                      callRecipient.avatar?.startsWith('/') ? (
                        <img
                          src={
                            callRecipient.avatar === '#00357A'
                              ? '/assets/images/Polytech_Logo.png'
                              : callRecipient.avatar
                          }
                          alt={`${callRecipient.name} avatar`}
                          className="call-avatar-img"
                        />
                      ) : (
                        <svg width="200" height="200" viewBox="0 0 200 200" fill="none">
                          <circle cx="100" cy="100" r="100" fill={callRecipient.avatar} />
                          <path
                            d="M100 60C87.85 60 78 69.85 78 82C78 94.15 87.85 104 100 104C112.15 104 122 94.15 122 82C122 69.85 112.15 60 100 60Z"
                            fill="#FFFFFF"
                          />
                          <path
                            d="M100 110C83.35 110 60 113.35 60 133.35V140H140V133.35C140 113.35 116.65 110 100 110Z"
                            fill="#FFFFFF"
                          />
                        </svg>
                      )}
                    </div>
                    {callStatus === 'connected' && (
                      <div className="call-status-overlay">
                        <div className="call-status-text">
                          Preview active · {String(Math.floor(callElapsed / 60)).padStart(2, '0')}:
                          {String(callElapsed % 60).padStart(2, '0')}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
              {/* Local camera preview */}
              <div className="call-video-self">
                <div className="call-video-avatar-small">
                  {isCameraOff ? (
                    <span className="call-camera-off">Camera off</span>
                  ) : (
                    <img src={profilePhoto} alt="You" className="call-avatar-img" />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Audio call interface */}
          {!isVideoCall && (
            <div className="call-audio-main">
              {callRecipient && (
                <div className="call-avatar-container">
                  <div className="call-avatar-large">
                    {callRecipient.avatar === '#00357A' || callRecipient.avatar?.startsWith('/') ? (
                      <img
                        src={
                          callRecipient.avatar === '#00357A'
                            ? '/assets/images/Polytech_Logo.png'
                            : callRecipient.avatar
                        }
                        alt={`${callRecipient.name} avatar`}
                        className="call-avatar-img"
                      />
                    ) : (
                      <svg width="200" height="200" viewBox="0 0 200 200" fill="none">
                        <circle cx="100" cy="100" r="100" fill={callRecipient.avatar} />
                        <path
                          d="M100 60C87.85 60 78 69.85 78 82C78 94.15 87.85 104 100 104C112.15 104 122 94.15 122 82C122 69.85 112.15 60 100 60Z"
                          fill="#FFFFFF"
                        />
                        <path
                          d="M100 110C83.35 110 60 113.35 60 133.35V140H140V133.35C140 113.35 116.65 110 100 110Z"
                          fill="#FFFFFF"
                        />
                      </svg>
                    )}
                  </div>
                  {callStatus === 'ready' && <div className="call-ringing-animation"></div>}
                </div>
              )}
              <div className="call-info">
                {callRecipient && (
                  <>
                    <h2 className="call-name">{callRecipient.name}</h2>
                    <p className="call-status-text">
                      {callStatus === 'ready'
                        ? 'Ready to preview'
                        : callStatus === 'connected'
                          ? `Preview active · ${String(Math.floor(callElapsed / 60)).padStart(
                              2,
                              '0',
                            )}:${String(callElapsed % 60).padStart(2, '0')}`
                          : 'Preview ended'}
                    </p>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Call controls */}
          <div className="call-controls">
            <button
              className={`call-control-btn mute-btn ${isMicMuted ? 'is-off' : ''}`}
              aria-label={isMicMuted ? 'Unmute microphone' : 'Mute microphone'}
              aria-pressed={isMicMuted}
              title={isMicMuted ? 'Microphone off' : 'Microphone on'}
              onClick={() => setIsMicMuted(!isMicMuted)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
              }}
            >
              <img
                src="/assets/icons/circle-microphone.svg"
                alt="Microphone"
                width="24"
                height="24"
                style={{ display: 'block', filter: 'brightness(0) invert(1)' }}
              />
              {isMicMuted && (
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    pointerEvents: 'none',
                  }}
                >
                  <line
                    x1="4"
                    y1="4"
                    x2="20"
                    y2="20"
                    stroke="white"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </button>

            {isVideoCall && (
              <button
                className={`call-control-btn video-btn ${isCameraOff ? 'is-off' : ''}`}
                aria-label={isCameraOff ? 'Turn on camera' : 'Turn off camera'}
                aria-pressed={isCameraOff}
                title={isCameraOff ? 'Camera off' : 'Camera on'}
                onClick={() => setIsCameraOff((value) => !value)}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  style={{ display: 'block' }}
                >
                  <path
                    d="M21 6.5L17 10.5V7C17 5.9 16.1 5 15 5H5C3.9 5 3 5.9 3 7V17C3 18.1 3.9 19 5 19H15C16.1 19 17 18.1 17 17V13.5L21 17.5V6.5ZM15 17H5V7H15V17Z"
                    fill="currentColor"
                  />
                </svg>
              </button>
            )}

            <button
              className={`call-control-btn speaker-btn ${!isSpeakerOn ? 'is-off' : ''}`}
              aria-label={isSpeakerOn ? 'Turn speaker off' : 'Turn speaker on'}
              aria-pressed={!isSpeakerOn}
              title={isSpeakerOn ? 'Speaker on' : 'Speaker off'}
              onClick={() => setIsSpeakerOn((value) => !value)}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                style={{ display: 'block' }}
              >
                <path
                  d="M3 9V15H7L12 20V4L7 9H3ZM16.5 12C16.5 10.23 15.5 8.71 14 7.97V16C15.5 15.29 16.5 13.77 16.5 12ZM14 3.23V5.29C16.89 6.15 19 8.83 19 12C19 15.17 16.89 17.85 14 18.71V20.77C18.01 19.86 21 16.28 21 12C21 7.72 18.01 4.14 14 3.23Z"
                  fill="currentColor"
                />
              </svg>
            </button>

            <button
              className="call-control-btn end-call-btn"
              aria-label="End call"
              onClick={endCall}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <img
                src="/assets/icons/phone-hang.svg"
                alt="End call"
                width="24"
                height="24"
                style={{ display: 'block', filter: 'brightness(0) invert(1)' }}
              />
            </button>

            {callStatus === 'ready' && (
              <button
                className="call-control-btn accept-btn"
                aria-label="Start call preview"
                title="Start preview"
                onClick={startPreview}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  style={{ display: 'block' }}
                >
                  <path d="M8 5.5v13l10-6.5-10-6.5Z" fill="currentColor" />
                </svg>
              </button>
            )}
          </div>
          <p className="call-control-status" role="status">
            Microphone {isMicMuted ? 'off' : 'on'} ·{' '}
            {isVideoCall && `Camera ${isCameraOff ? 'off' : 'on'} · `}Speaker{' '}
            {isSpeakerOn ? 'on' : 'off'}
          </p>
          {callStatus === 'ready' && (
            <p className="call-demo-hint">Select the green button to start the preview.</p>
          )}
        </div>
      </div>
    </div>
  )
}
