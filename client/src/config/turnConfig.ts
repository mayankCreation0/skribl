/**
 * TURN Server Configuration
 * 
 * For production, sign up at https://www.metered.ca/stun-turn
 * Get your own FREE credentials (500 MB/month)
 * 
 * Replace the credentials below with your own
 */

export const getTurnServers = () => {
  // Option 1: Use environment variables (recommended for production)
  const meteredUsername = import.meta.env.VITE_METERED_USERNAME
  const meteredCredential = import.meta.env.VITE_METERED_CREDENTIAL

  return [
    // Multiple STUN servers for better NAT discovery (FREE & UNLIMITED)
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' },
    
    // OpenRelay TURN Servers (public, may be unreliable)
    {
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    
    // Metered TURN Servers (get your own FREE account!)
    // Sign up at: https://www.metered.ca/stun-turn
    ...(meteredUsername && meteredCredential
      ? [
          {
            urls: 'turn:relay.metered.ca:80',
            username: meteredUsername,
            credential: meteredCredential,
          },
          {
            urls: 'turn:relay.metered.ca:443',
            username: meteredUsername,
            credential: meteredCredential,
          },
          {
            urls: 'turn:relay.metered.ca:443?transport=tcp',
            username: meteredUsername,
            credential: meteredCredential,
          },
        ]
      : [
          // Fallback public credentials (replace with your own!)
          {
            urls: 'turn:relay.metered.ca:80',
            username: 'e919b4f1dba6f5c52f8e38a5',
            credential: 'DQ8rY8K1OmVQO3Dq',
          },
          {
            urls: 'turn:relay.metered.ca:443',
            username: 'e919b4f1dba6f5c52f8e38a5',
            credential: 'DQ8rY8K1OmVQO3Dq',
          },
          {
            urls: 'turn:relay.metered.ca:443?transport=tcp',
            username: 'e919b4f1dba6f5c52f8e38a5',
            credential: 'DQ8rY8K1OmVQO3Dq',
          },
        ]),
  ]
}

/**
 * How to use your own Metered credentials:
 * 
 * 1. Sign up for FREE at https://www.metered.ca/stun-turn (500 MB/month free!)
 * 
 * 2. Get your credentials from the dashboard
 * 
 * 3. Add to your .env file:
 *    VITE_METERED_USERNAME=your_username_here
 *    VITE_METERED_CREDENTIAL=your_credential_here
 * 
 * 4. Redeploy - that's it!
 */

