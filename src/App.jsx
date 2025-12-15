import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import './App.css'

// Constants
const PAGES = {
  SIGNIN: 'signin',
  SIGNUP: 'signup',
  FORGOT_PASSWORD: 'forgotpassword',
  DASHBOARD: 'dashboard',
  DELETE_ACCOUNT_VERIFY: 'deleteaccountverify',
  CALL: 'call',
  VIDEO_CALL: 'videocall'
}

const NAV_ITEMS = ['home', 'messages', 'library', 'notifications', 'settings']
const ADMIN_NAV_ITEMS = ['overview', 'notifications', 'users', 'reported_content', 'reports_logs', 'system_settings', 'settings']
const USER_TYPES = ['student', 'professor', 'admin']
const CHAT_FILTERS = ['All', 'Unread', 'Groups', 'Archived']
const NOTIFICATION_FILTERS = ['All', 'Resources', 'Friends']
const SETTINGS_CATEGORIES = [
  { id: 'account', name: 'Account', icon: 'user' },
  { id: 'security', name: 'Security', icon: 'security' },
  { id: 'privacy', name: 'Privacy', icon: 'lock' },
  { id: 'notifications', name: 'Notifications', icon: 'bell' },
  { id: 'preferences', name: 'Preferences', icon: 'settings' },
  { id: 'help', name: 'Help', icon: 'interrogation' },
  { id: 'about', name: 'About', icon: 'about' }
]
const PASSWORD_MIN_LENGTH = 6
const VERIFICATION_CODE_LENGTH = 4
const POLYTECH_EMAIL_DOMAIN = '@polytechnic.am'

// Validation Constants
const VALIDATION_MESSAGES = {
  EMAIL_REQUIRED: 'Email is required',
  EMAIL_INVALID: `Email must end with ${POLYTECH_EMAIL_DOMAIN}`,
  PASSWORD_REQUIRED: 'Password is required',
  PASSWORD_TOO_SHORT: `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
  CONFIRM_PASSWORD_REQUIRED: 'Please confirm your password',
  PASSWORDS_MISMATCH: 'Passwords do not match',
  GROUP_NUMBER_REQUIRED: 'Group number is required',
  DEPARTMENT_REQUIRED: 'Please select at least one department',
  SUBJECTS_REQUIRED: 'Please select at least one subject',
  CODE_INCOMPLETE: 'Please enter the complete 4-digit code',
  CODE_INVALID: 'Invalid verification code'
}

// SVG Icons Components
const PasswordIconVisible = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path d="M10 3C5 3 1.73 7.11 1 10C1.73 12.89 5 17 10 17C15 17 18.27 12.89 19 10C18.27 7.11 15 3 10 3ZM10 15C7.24 15 5 12.76 5 10C5 7.24 7.24 5 10 5C12.76 5 15 7.24 15 10C15 12.76 12.76 15 10 15ZM10 7C8.34 7 7 8.34 7 10C7 11.66 8.34 13 10 13C11.66 13 13 11.66 13 10C13 8.34 11.66 7 10 7Z" fill="#666"/>
  </svg>
)

const PasswordIconHidden = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path d="M10 3C5 3 1.73 7.11 1 10C1.73 12.89 5 17 10 17C15 17 18.27 12.89 19 10C18.27 7.11 15 3 10 3ZM10 15C7.24 15 5 12.76 5 10C5 7.24 7.24 5 10 5C12.76 5 15 7.24 15 10C15 12.76 12.76 15 10 15ZM10 7C8.34 7 7 8.34 7 10C7 11.66 8.34 13 10 13C11.66 13 13 11.66 13 10C13 8.34 11.66 7 10 7Z" fill="#666"/>
    <line x1="2" y1="2" x2="18" y2="18" stroke="#666" strokeWidth="2"/>
  </svg>
)

// Data Constants
const AVAILABLE_SUBJECTS = [
  'Data Structures', 'Algorithms', 'Database Systems', 'Computer Networks',
  'Software Engineering', 'Operating Systems', 'Web Development', 'Machine Learning',
  'Cybersecurity', 'Computer Graphics', 'Artificial Intelligence', 'Mobile Development'
]

const AVAILABLE_GROUP_NUMBERS = [
  'IT 101', 'IT 102', 'IT 103', 'IT 104', 'IT 105',
  'IT 201', 'IT 202', 'IT 203', 'IT 204', 'IT 205',
  'IT 301', 'IT 302', 'IT 303', 'IT 304', 'IT 305',
  'IT 401', 'IT 402', 'IT 403', 'IT 404', 'IT 405',
  'IT 755'
]

const AVAILABLE_DEPARTMENTS = [
  'Computer Science', 'Mathematics', 'Physics', 'Electrical Engineering',
  'Mechanical Engineering', 'Civil Engineering', 'Chemistry', 'Biology',
  'Economics', 'Business Administration', 'Architecture', 'Design'
]

const INITIAL_POSTS = [
  { 
    id: 1, 
    author: 'Dr. Kevin Smith', 
    authorAvatar: '#E91E63', 
    content: 'image', 
    image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/Tux.svg/300px-Tux.svg.png',
    text: 'Linux - The powerful open-source operating system used by millions of developers and organizations worldwide.',
    likes: 174, 
    comments: 23, 
    time: '2 hours ago',
    commentsList: [
      { id: 1, author: 'John Doe', text: 'Great post! Linux is indeed powerful.', time: '1 hour ago' },
      { id: 2, author: 'Jane Smith', text: 'Love using Linux for development!', time: '45 min ago' }
    ]
  },
  { 
    id: 2, 
    author: 'Prof. Anna Petrosyan', 
    authorAvatar: '#4CAF50', 
    content: 'text', 
    text: 'Reminder: Data Structures exam is scheduled for next Monday. Please review chapters 5-8. Good luck!', 
    likes: 89, 
    comments: 12, 
    time: '5 hours ago',
    commentsList: [
      { id: 1, author: 'Student A', text: 'Thank you for the reminder!', time: '4 hours ago' },
      { id: 2, author: 'Student B', text: 'Will definitely review those chapters.', time: '3 hours ago' }
    ]
  },
  { 
    id: 3, 
    author: 'Dr. Michael Johnson', 
    authorAvatar: '#FF9800', 
    content: 'announcement', 
    text: 'New research opportunity available for Computer Science students. Apply by Friday!', 
    likes: 156, 
    comments: 45, 
    time: '1 day ago',
    commentsList: [
      { id: 1, author: 'Sarah Lee', text: 'This sounds interesting! Where can I apply?', time: '23 hours ago' },
      { id: 2, author: 'Mike Johnson', text: 'Looking forward to applying!', time: '20 hours ago' }
    ]
  }
]

const CHATS = [
  { 
    id: 1, 
    name: 'Պրոֆ. Անահիտ Մելքոնյան', 
    avatar: '#FFC107', 
    lastMessage: 'How are you?', 
    time: '23:11', 
    unread: false,
    messages: [
      { id: 1, text: 'Hello', sender: 'them', time: '19:00' },
      { id: 2, text: 'How are you?', sender: 'them', time: '19:05' }
    ]
  },
  { 
    id: 2, 
    name: 'Դավիթ Գրիգորյան', 
    avatar: '#4CAF50', 
    lastMessage: 'The audio call ended', 
    time: '21:03', 
    unread: false,
    sent: true,
    messages: [
      { id: 1, text: 'Hi there', sender: 'me', time: '20:00' },
      { id: 2, text: 'Call me', sender: 'me', time: '21:00' }
    ]
  },
  { 
    id: 3, 
    name: 'Պրոֆ. Արամ Դավթյան', 
    avatar: '#F44336', 
    lastMessage: 'Լավ 😊', 
    time: '19:15', 
    unread: false,
    read: true,
    messages: [
      { id: 1, text: 'Good evening', sender: 'them', time: '18:00' },
      { id: 2, text: 'Լավ 😊', sender: 'them', time: '19:15' }
    ]
  },
  { 
    id: 4, 
    name: 'Էլեն Կարապետյան', 
    avatar: '#9E9E9E', 
    lastMessage: 'Շնորհակալ եմ', 
    time: 'Yesterday', 
    unread: false,
    active: true,
    messages: [
      { id: 1, text: 'Hello!', sender: 'them', time: 'Yesterday 10:00' },
      { id: 2, text: 'How can I help you?', sender: 'them', time: 'Yesterday 10:05' },
      { id: 3, text: 'Thank you for your help', sender: 'me', time: 'Yesterday 11:00' },
      { id: 4, text: 'No worries', sender: 'them', time: 'Yesterday 12:00' }
    ]
  },
  { 
    id: 5, 
    name: 'IT 755', 
    avatar: '#00357A', 
    lastMessage: 'Անի Հարությունյան: 👋', 
    time: 'Yesterday', 
    unread: false,
    messages: [
      { id: 1, text: 'Hello everyone', sender: 'them', time: 'Yesterday 09:00' },
      { id: 2, text: 'Անի Հարությունյան: 👋', sender: 'them', time: 'Yesterday 10:00' }
    ]
  },
  { 
    id: 6, 
    name: 'Մարիա Հակոբյան', 
    avatar: '#9E9E9E', 
    lastMessage: 'The audio call ended', 
    time: 'Monday', 
    unread: false,
    read: true,
    messages: [
      { id: 1, text: 'Hi', sender: 'them', time: 'Monday 15:00' }
    ]
  },
  { 
    id: 7, 
    name: 'Արման Սարգսյան', 
    avatar: '#E91E63', 
    lastMessage: 'See you tomorrow!', 
    time: 'Sunday', 
    unread: true,
    sent: true,
    read: true,
    messages: [
      { id: 1, text: 'Hey!', sender: 'them', time: 'Sunday 14:00' },
      { id: 2, text: 'See you tomorrow!', sender: 'me', time: 'Sunday 15:00' }
    ]
  }
]

const NOTIFICATIONS = [
  {
    id: 1,
    type: 'subject',
    icon: 'refresh',
    text: 'Check the updates in the MSSQL subject',
    time: '8m',
    dotColor: 'blue',
    background: 'gradient-green-yellow'
  },
  {
    id: 2,
    type: 'subject',
    icon: 'list-check',
    text: 'You have 5 new quizes from Algorithms',
    time: '3hr',
    dotColor: 'blue',
    background: 'light-blue'
  },
  {
    id: 3,
    type: 'friend',
    icon: 'followers',
    text: 'New friend request : Anna Kirakosyan',
    time: '1day',
    dotColor: 'pink',
    background: 'gradient-red-purple'
  },
  {
    id: 4,
    type: 'friend',
    icon: 'picture',
    text: 'Check out new posts from your friends',
    time: '2day',
    dotColor: null,
    background: 'white'
  },
  {
    id: 5,
    type: 'friend',
    icon: 'hands-clapping',
    text: 'Alex Mesropyan just graduated. Congratulate',
    time: '2day',
    dotColor: null,
    background: 'white'
  },
  {
    id: 6,
    type: 'friend',
    icon: 'picture',
    text: 'Check out the new post from Dr. Meline Sargsyan',
    time: '6day',
    dotColor: null,
    background: 'white'
  },
  {
    id: 7,
    type: 'friend',
    icon: 'followers',
    text: 'New friend request : Karen Minasyan',
    time: '1week',
    dotColor: null,
    background: 'white'
  },
  {
    id: 8,
    type: 'subject',
    icon: 'refresh',
    text: 'Check the updates in the Operating Systems subject',
    time: '2week',
    dotColor: null,
    background: 'white'
  }
]

// Helper Functions
const validateEmail = (email) => {
  if (!email) return VALIDATION_MESSAGES.EMAIL_REQUIRED
  if (!email.endsWith(POLYTECH_EMAIL_DOMAIN)) return VALIDATION_MESSAGES.EMAIL_INVALID
  return ''
}

const validatePassword = (password) => {
  if (!password) return VALIDATION_MESSAGES.PASSWORD_REQUIRED
  if (password.length < PASSWORD_MIN_LENGTH) return VALIDATION_MESSAGES.PASSWORD_TOO_SHORT
  return ''
}

const generateVerificationCode = () => {
  return Math.floor(1000 + Math.random() * 9000).toString()
}

const getNavIconPath = (nav) => {
  const iconMap = {
    messages: 'envelope',
    library: 'catalog-magazine',
    notifications: 'bell',
    settings: 'settings',
    home: 'home'
  }
  return iconMap[nav] || 'home'
}

// Components
const PasswordInput = ({ 
  value, 
  onChange, 
  onBlur, 
  error, 
  placeholder, 
  show, 
  onToggle, 
  id, 
  required = true 
}) => {
  return (
    <div className="input-group">
      <div className="input-wrapper">
        <input
          type={show ? "text" : "password"}
          id={id}
          placeholder={placeholder}
          value={value || ''}
          onChange={onChange}
          onBlur={onBlur}
          className={`input-field ${error ? 'error' : ''}`}
          required={required}
          minLength={PASSWORD_MIN_LENGTH}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <button 
          type="button" 
          className="password-toggle" 
          onClick={onToggle} 
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
        >
          {show ? <PasswordIconVisible /> : <PasswordIconHidden />}
        </button>
      </div>
      {error && (
        <span id={`${id}-error`} className="error-message" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}

function App() {
  // Helper function to initialize state from localStorage
  const initStateFromStorage = (key, defaultValue) => {
    const saved = localStorage.getItem(key)
    if (saved) {
      try {
        return JSON.parse(saved)
      } catch {
        return defaultValue
      }
    }
    return defaultValue
  }

  // State Management
  const [currentPage, setCurrentPage] = useState(PAGES.SIGNIN)
  const [activeNav, setActiveNav] = useState('home')
  const [selectedChat, setSelectedChat] = useState(4)
  const [chatFilter, setChatFilter] = useState('All')
  const [notificationFilter, setNotificationFilter] = useState('All')
  const [viewedNotifications, setViewedNotifications] = useState(() => {
    const saved = localStorage.getItem('viewedNotifications')
    return saved ? new Set(JSON.parse(saved)) : new Set()
  })
  const [selectedSetting, setSelectedSetting] = useState('account')
  const [callType, setCallType] = useState(null) // 'call' or 'videocall'
  const [callRecipient, setCallRecipient] = useState(null) // chat object
  const [callStatus, setCallStatus] = useState('ringing') // 'ringing', 'connected', 'ended'
  const [isMicMuted, setIsMicMuted] = useState(false) // Track if microphone is muted
  const [messageInput, setMessageInput] = useState('')
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const emojiPickerRef = useRef(null)
  const messageFileInputRef = useRef(null)
  const [messageMedia, setMessageMedia] = useState(null) // Track attached media
  const [chats, setChats] = useState(CHATS)
  const [isTyping, setIsTyping] = useState({}) // { chatId: boolean }
  const [sendingMessages, setSendingMessages] = useState({}) // { messageId: 'sending' | 'sent' | 'delivered' | 'read' | 'error' }
  const messagesEndRef = useRef(null)
  const messagesAreaRef = useRef(null)
  const [pinnedChats, setPinnedChats] = useState(new Set()) // Set of pinned chat IDs
  const [mutedChats, setMutedChats] = useState(new Set()) // Set of muted chat IDs
  const [showChatMenu, setShowChatMenu] = useState(false)
  const chatMenuRef = useRef(null)
  const [archivedChats, setArchivedChats] = useState(new Set()) // Set of archived chat IDs
  const [chatSearchQuery, setChatSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [showSearchResults, setShowSearchResults] = useState(false)
  const searchResultsRef = useRef(null)
  
  // Settings state
  const getDefaultAccountData = (userType) => {
    if (userType === 'professor') {
      return {
        name: 'Anna',
        surname: 'Petrosyan',
        email: 'petrosyan@polytechnic.am',
        phoneCountryCode: '',
        phone: '',
        groupId: 'Computer Science',
        info: 'Professor of Computer Science'
      }
    }
    if (userType === 'admin') {
      return {
        name: 'Admin',
        surname: 'User',
        email: 'admin@polytechnic.am',
        phoneCountryCode: '+374',
        phone: '',
        groupId: 'Administration',
        info: 'Platform Administrator'
      }
    }
    return {
      name: 'Jack',
      surname: 'Griffin',
      email: 'jackgriffin@polytechnic.am',
      phoneCountryCode: '+374',
      phone: '',
      groupId: 'IT 755',
      info: 'Bachelor: Computer Science'
    }
  }

  const [accountData, setAccountData] = useState(() => {
    const saved = localStorage.getItem('accountData')
    const savedUserType = localStorage.getItem('userType') || 'student'
    if (saved) {
      try {
        return JSON.parse(saved)
      } catch {
        return getDefaultAccountData(savedUserType)
      }
    }
    return getDefaultAccountData(savedUserType)
  })
  const [emailError, setEmailError] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const [profilePhoto, setProfilePhoto] = useState(() => {
    const saved = localStorage.getItem('profilePhoto')
    if (saved) return saved
    const savedUserType = localStorage.getItem('userType')
    if (savedUserType === 'admin') return '/costumer-service.png'
    if (savedUserType === 'professor') return '/professor.png'
    return '/student.png'
  })
  
  // Save accountData to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('accountData', JSON.stringify(accountData))
  }, [accountData])
  
  // Save profilePhoto to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('profilePhoto', profilePhoto)
  }, [profilePhoto])
  const fileInputRef = useRef(null)
  
  // Country codes with flags and phone length requirements
  const COUNTRY_CODES = [
    { code: '+374', name: 'Armenia', flag: '🇦🇲', length: 8 },
    { code: '+995', name: 'Georgia', flag: '🇬🇪', length: 9 },
    { code: '+7', name: 'Russia', flag: '🇷🇺', length: 10 },
    { code: '+380', name: 'Ukraine', flag: '🇺🇦', length: 9 },
    { code: '+375', name: 'Belarus', flag: '🇧🇾', length: 9 },
    { code: '+98', name: 'Iran', flag: '🇮🇷', length: 10 },
    { code: '+963', name: 'Syria', flag: '🇸🇾', length: 9 },
    { code: '+961', name: 'Lebanon', flag: '🇱🇧', length: 8 },
    { code: '+964', name: 'Iraq', flag: '🇮🇶', length: 10 },
    { code: '+1', name: 'US/Canada', flag: '🇺🇸', length: 10 },
    { code: '+44', name: 'UK', flag: '🇬🇧', length: 10 },
    { code: '+33', name: 'France', flag: '🇫🇷', length: 9 },
    { code: '+49', name: 'Germany', flag: '🇩🇪', length: 11 },
    { code: '+86', name: 'China', flag: '🇨🇳', length: 11 },
    { code: '+91', name: 'India', flag: '🇮🇳', length: 10 },
    { code: '+39', name: 'Italy', flag: '🇮🇹', length: 10 },
    { code: '+34', name: 'Spain', flag: '🇪🇸', length: 9 },
    { code: '+31', name: 'Netherlands', flag: '🇳🇱', length: 9 },
    { code: '+32', name: 'Belgium', flag: '🇧🇪', length: 9 },
    { code: '+41', name: 'Switzerland', flag: '🇨🇭', length: 9 },
    { code: '+46', name: 'Sweden', flag: '🇸🇪', length: 9 },
    { code: '+47', name: 'Norway', flag: '🇳🇴', length: 8 },
    { code: '+45', name: 'Denmark', flag: '🇩🇰', length: 8 },
    { code: '+358', name: 'Finland', flag: '🇫🇮', length: 9 },
    { code: '+48', name: 'Poland', flag: '🇵🇱', length: 9 },
    { code: '+40', name: 'Romania', flag: '🇷🇴', length: 9 },
    { code: '+359', name: 'Bulgaria', flag: '🇧🇬', length: 9 },
    { code: '+30', name: 'Greece', flag: '🇬🇷', length: 10 }
  ]

  // Phone number exact length requirements by country code
  const PHONE_LENGTH_LIMITS = COUNTRY_CODES.reduce((acc, country) => {
    acc[country.code] = country.length
    return acc
  }, {})
  
  const handlePhotoChange = useCallback((file, setPhoto, saveToStorage = false, storageKey = null) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      alert('Image size should be less than 5MB')
      return
    }
    const reader = new FileReader()
    reader.onloadend = () => {
      setPhoto(reader.result)
      if (saveToStorage && storageKey) {
        localStorage.setItem(storageKey, reader.result)
      }
    }
    reader.readAsDataURL(file)
  }, [])

  const handleProfilePhotoChange = useCallback((e) => {
    handlePhotoChange(e.target.files?.[0], setProfilePhoto)
  }, [handlePhotoChange])
  const [notificationSettings, setNotificationSettings] = useState({
    // Connecting with others
    followerRequests: true,
    requestAccepted: true,
    mentionsOrTags: true,
    // Posting and commenting
    commentsOnPost: true,
    repliesToComment: true,
    taggedInPostOrComment: true,
    reactionsToPostOrComment: true,
    // Assignments and deadlines
    feedbackOrGrades: true,
    courseMaterialsAdded: true,
    lecturerUpdates: true,
    // Messages and chats
    newMessages: true,
    addedToGroupChat: true,
    reactionsToMessage: true,
    removedFromChat: true,
    // Email and notification preferences
    emailNotifications: true,
    pushNotifications: true,
    quietHours: false,
    quietHoursStart: '22:00',
    quietHoursEnd: '08:00'
  })
  // Privacy Settings
  const [privacySettings, setPrivacySettings] = useState({
    profileVisibility: 'followers', // 'everyone', 'followers'
    showEmail: false,
    showPhone: false,
    allowFollowerRequests: true,
    whoCanSeeMyPosts: 'followers', // 'public', 'followers', 'private'
    showOnlineStatus: true,
    showReadReceipts: true
  })
  
  // Preferences
  const [preferences, setPreferences] = useState(() => {
    const saved = localStorage.getItem('preferences')
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        return {
          language: parsed.language || 'en',
          theme: parsed.theme || 'light'
        }
      } catch {
        return { language: 'en', theme: 'light' }
      }
    }
    return { language: 'en', theme: 'light' }
  })
  
  const [securitySubPage, setSecuritySubPage] = useState(null)
  const [settingsCurrentPassword, setSettingsCurrentPassword] = useState('')
  const [settingsNewPassword, setSettingsNewPassword] = useState('')
  const [settingsConfirmPassword, setSettingsConfirmPassword] = useState('')
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPasswordSettings, setShowNewPasswordSettings] = useState(false)
  const [showConfirmPasswordSettings, setShowConfirmPasswordSettings] = useState(false)
  const [settingsPasswordError, setSettingsPasswordError] = useState('')
  const [blockedUsers, setBlockedUsers] = useState([
    { id: 1, name: 'John Doe', email: 'john@polytechnic.am', blockedDate: '2024-01-15' },
    { id: 2, name: 'Jane Smith', email: 'jane@polytechnic.am', blockedDate: '2024-02-20' }
  ])
  const [activeSessions, setActiveSessions] = useState([
    { id: 1, device: 'Chrome on Windows', location: 'Yerevan, Armenia', lastActive: '2 hours ago', current: true },
    { id: 2, device: 'Safari on iPhone', location: 'Yerevan, Armenia', lastActive: '1 day ago', current: false },
    { id: 3, device: 'Firefox on Mac', location: 'Gyumri, Armenia', lastActive: '3 days ago', current: false }
  ])
  
  // Profile State
  const [profileFollowers, setProfileFollowers] = useState(245)
  const [profileFollowing, setProfileFollowing] = useState(189)
  const [profilePosts, setProfilePosts] = useState(42)
  const [showFollowersModal, setShowFollowersModal] = useState(false)
  const [showFollowingModal, setShowFollowingModal] = useState(false)
  const [viewingUserId, setViewingUserId] = useState(null)
  const [posts, setPosts] = useState(INITIAL_POSTS.map(post => ({
    ...post,
    commentsList: post.commentsList || []
  })))
  const [likedPosts, setLikedPosts] = useState(new Set())
  const [openComments, setOpenComments] = useState(new Set()) // Track which posts have comments open
  const [commentInputs, setCommentInputs] = useState({}) // Track comment input for each post
  const [openPostMenu, setOpenPostMenu] = useState(null) // Track which post menu is open
  const [showShareDialog, setShowShareDialog] = useState(null) // Track which post share dialog is open
  const [userPosts, setUserPosts] = useState([
    { id: 100, text: 'Just finished my Data Structures project! 🎉', likes: 24, comments: 5, time: '2 hours ago' },
    { id: 101, text: 'Great lecture today on algorithms. Thanks Prof. Petrosyan!', likes: 18, comments: 3, time: '1 day ago' },
    { id: 102, text: 'Looking for study partners for the upcoming exam. Anyone interested?', likes: 31, comments: 12, time: '3 days ago' }
  ])
  const [likedUserPosts, setLikedUserPosts] = useState(new Set())
  const [profileTab, setProfileTab] = useState('posts') // 'posts', 'activity', or 'saved'
  const [commentedPosts, setCommentedPosts] = useState(new Set()) // Track posts user commented on
  const [savedPosts, setSavedPosts] = useState(new Set()) // Track saved post IDs
  const [postInteractionTimestamps, setPostInteractionTimestamps] = useState({}) // Track last interaction time for each post
  
  // Post Creation State
  const [showPostModal, setShowPostModal] = useState(false)
  const [postText, setPostText] = useState('')
  const [postMedia, setPostMedia] = useState(null)
  const [postVisibility, setPostVisibility] = useState('Anyone')
  const [showVisibilityDropdown, setShowVisibilityDropdown] = useState(false)
  
  // Sample followers and following data
  const [followersList, setFollowersList] = useState([
    { id: 1, name: 'Anna', surname: 'Petrosyan', email: 'anna.petrosyan@polytechnic.am', groupId: 'IT 201', avatar: '/student.png' },
    { id: 2, name: 'David', surname: 'Hakobyan', email: 'david.hakobyan@polytechnic.am', groupId: 'IT 202', avatar: '/student.png' },
    { id: 3, name: 'Maria', surname: 'Sargsyan', email: 'maria.sargsyan@polytechnic.am', groupId: 'IT 301', avatar: '/student.png' },
    { id: 4, name: 'Tigran', surname: 'Avetisyan', email: 'tigran.avetisyan@polytechnic.am', groupId: 'IT 302', avatar: '/student.png' },
    { id: 5, name: 'Lilit', surname: 'Grigoryan', email: 'lilit.grigoryan@polytechnic.am', groupId: 'IT 401', avatar: '/student.png' },
    { id: 6, name: 'Arman', surname: 'Martirosyan', email: 'arman.martirosyan@polytechnic.am', groupId: 'IT 201', avatar: '/student.png' },
    { id: 7, name: 'Nare', surname: 'Karapetyan', email: 'nare.karapetyan@polytechnic.am', groupId: 'IT 303', avatar: '/student.png' },
    { id: 8, name: 'Vardan', surname: 'Harutyunyan', email: 'vardan.harutyunyan@polytechnic.am', groupId: 'IT 402', avatar: '/student.png' }
  ])
  
  const [followingList, setFollowingList] = useState([
    { id: 101, name: 'Prof.', surname: 'Petrosyan', email: 'petrosyan@polytechnic.am', groupId: 'Faculty', avatar: '/professor.png' },
    { id: 102, name: 'Sara', surname: 'Melikyan', email: 'sara.melikyan@polytechnic.am', groupId: 'IT 201', avatar: '/student.png' },
    { id: 103, name: 'Hovhannes', surname: 'Babayan', email: 'hovhannes.babayan@polytechnic.am', groupId: 'IT 202', avatar: '/student.png' },
    { id: 104, name: 'Ani', surname: 'Vardanyan', email: 'ani.vardanyan@polytechnic.am', groupId: 'IT 301', avatar: '/student.png' },
    { id: 105, name: 'Gor', surname: 'Sahakyan', email: 'gor.sahakyan@polytechnic.am', groupId: 'IT 302', avatar: '/student.png' }
  ])
  
  // Recommended Users (users not in following list)
  const [recommendedUsers] = useState([
    { id: 101, name: 'Lilit', surname: 'Avetisyan', email: 'lilit.avetisyan@polytechnic.am', groupId: 'IT 201', avatar: '/student.png', mutualConnections: 3 },
    { id: 102, name: 'Karen', surname: 'Grigoryan', email: 'karen.grigoryan@polytechnic.am', groupId: 'IT 302', avatar: '/student.png', mutualConnections: 5 },
    { id: 103, name: 'Narine', surname: 'Harutyunyan', email: 'narine.harutyunyan@polytechnic.am', groupId: 'IT 401', avatar: '/student.png', mutualConnections: 0 },
    { id: 104, name: 'Dr. Tigran', surname: 'Sargsyan', email: 'tigran.sargsyan@polytechnic.am', groupId: 'Faculty', avatar: '/professor.png', mutualConnections: 8 },
    { id: 105, name: 'Armen', surname: 'Khachatryan', email: 'armen.khachatryan@polytechnic.am', groupId: 'IT 202', avatar: '/student.png', mutualConnections: 4 }
  ])
  
  // Library/Resources State
  const [selectedSubject, setSelectedSubject] = useState('')
  const [selectedGroup, setSelectedGroup] = useState('')
  const [resourceFilter, setResourceFilter] = useState('all') // 'all', 'my-resources', 'pending'
  const [showUploadForm, setShowUploadForm] = useState(false)
  const [uploadFormData, setUploadFormData] = useState({
    title: '',
    type: 'link', // 'youtube', 'link', 'book', 'presentation'
    url: '',
    description: '',
    subject: '',
    groups: []
  })
  // Access control state
  const [selectedGroupSubject, setSelectedGroupSubject] = useState(null) // { group: 'IT 201', subject: 'Data Structures' }
  // eslint-disable-next-line no-unused-vars
  const [accessCodes] = useState({}) // Map of group-subject to access codes (professors set these)
  const [grantedAccess, setGrantedAccess] = useState(new Set()) // Set of 'group-subject' strings user has access to
  const [showCodeDialog, setShowCodeDialog] = useState(false)
  const [codeInput, setCodeInput] = useState('')
  const [codeDialogGroupSubject, setCodeDialogGroupSubject] = useState(null)
  const [showJoinRequestDialog, setShowJoinRequestDialog] = useState(false)
  const [joinRequestGroupSubject, setJoinRequestGroupSubject] = useState(null)
  const [joinRequests, setJoinRequests] = useState([]) // Array of join requests that professors can manage
  const [showManageCodesDialog, setShowManageCodesDialog] = useState(false)
  const [showManageViewersDialog, setShowManageViewersDialog] = useState(false)
  const [editingCodeKey, setEditingCodeKey] = useState(null)
  const [newCodeInput, setNewCodeInput] = useState('')
  const [resourceAccessCodes, setResourceAccessCodes] = useState({
    // Mock access codes: 'group-subject' => 'code'
    'IT 201-Data Structures': 'DS201',
    'IT 202-Data Structures': 'DS202',
    'IT 201-Database Systems': 'DB201',
    'IT 202-Database Systems': 'DB202',
    'IT 203-Database Systems': 'DB203',
    'IT 301-Algorithms': 'ALG301',
    'IT 302-Algorithms': 'ALG302',
    'IT 303-Algorithms': 'ALG303',
    'IT 401-Web Development': 'WEB401',
    'IT 402-Web Development': 'WEB402',
    'IT 301-Operating Systems': 'OS301',
    'IT 302-Operating Systems': 'OS302'
  })
  const [resources] = useState([
    {
      id: 1,
      title: 'Introduction to Data Structures',
      type: 'youtube',
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      description: 'Complete course on data structures fundamentals',
      subject: 'Data Structures',
      groups: ['IT 201', 'IT 202'],
      author: 'Dr. Kevin Smith',
      date: '2024-01-15'
    },
    {
      id: 2,
      title: 'Algorithms Textbook - PDF',
      type: 'book',
      url: 'https://example.com/algorithms-book.pdf',
      description: 'Comprehensive algorithms textbook for CS students',
      subject: 'Algorithms',
      groups: ['IT 301', 'IT 302', 'IT 303'],
      author: 'Prof. Anna Petrosyan',
      date: '2024-02-10'
    },
    {
      id: 3,
      title: 'Database Design Principles',
      type: 'presentation',
      url: 'https://example.com/db-presentation.pptx',
      description: 'Slides covering database design and normalization',
      subject: 'Database Systems',
      groups: ['IT 201', 'IT 202', 'IT 203'],
      author: 'Dr. Michael Johnson',
      date: '2024-02-20'
    },
    {
      id: 4,
      title: 'Web Development Resources',
      type: 'link',
      url: 'https://developer.mozilla.org',
      description: 'Comprehensive web development documentation and tutorials',
      subject: 'Web Development',
      groups: ['IT 401', 'IT 402'],
      author: 'Prof. Sarah Williams',
      date: '2024-03-01'
    },
    {
      id: 5,
      title: 'Operating Systems Lecture Series',
      type: 'youtube',
      url: 'https://www.youtube.com/watch?v=example',
      description: 'Complete lecture series on operating systems concepts',
      subject: 'Operating Systems',
      groups: ['IT 301', 'IT 302'],
      author: 'Dr. Robert Brown',
      date: '2024-03-05'
    }
  ])
  
  // Admin State Management
  const [adminActiveNav, setAdminActiveNav] = useState('overview')
  const [adminUsers, setAdminUsers] = useState([
    { id: 1, name: 'Jack', surname: 'Griffin', email: 'jackgriffin@polytechnic.am', type: 'student', groupId: 'IT 755', status: 'active', verified: true, registeredDate: '2024-01-15', graduationDate: null, archived: false },
    { id: 2, name: 'Anna', surname: 'Petrosyan', email: 'petrosyan@polytechnic.am', type: 'professor', groupId: 'Faculty', status: 'active', verified: true, registeredDate: '2024-01-10', graduationDate: null, archived: false },
    { id: 3, name: 'David', surname: 'Hakobyan', email: 'david.hakobyan@polytechnic.am', type: 'student', groupId: 'IT 201', status: 'active', verified: false, registeredDate: '2024-02-20', graduationDate: null, archived: false },
    { id: 4, name: 'Sara', surname: 'Melikyan', email: 'sara.melikyan@polytechnic.am', type: 'student', groupId: 'IT 202', status: 'suspended', verified: true, registeredDate: '2024-01-18', graduationDate: null, archived: false },
    { id: 5, name: 'Michael', surname: 'Johnson', email: 'michael.johnson@polytechnic.am', type: 'professor', groupId: 'Faculty', status: 'active', verified: true, registeredDate: '2024-01-05', graduationDate: null, archived: false },
    { id: 6, name: 'Emma', surname: 'Wilson', email: 'emma.wilson@polytechnic.am', type: 'student', groupId: 'IT 301', status: 'active', verified: true, registeredDate: '2020-09-01', graduationDate: '2024-06-15', archived: true }
  ])
  const [userFilter, setUserFilter] = useState('all') // 'all', 'student', 'professor', 'active', 'suspended', 'unverified', 'archived', 'graduated'
  const [userSearchQuery, setUserSearchQuery] = useState('')
  const [selectedUser, setSelectedUser] = useState(null)
  const [showGraduationModal, setShowGraduationModal] = useState(false)
  const [graduationDate, setGraduationDate] = useState('')
  const [reportedContent, setReportedContent] = useState([
    { id: 1, type: 'post', contentId: 1, reportedBy: 'user@polytechnic.am', reason: 'Inappropriate content', status: 'pending', date: '2024-03-15', content: 'Sample post content...', author: 'John Doe' },
    { id: 2, type: 'comment', contentId: 23, reportedBy: 'user2@polytechnic.am', reason: 'Spam', status: 'pending', date: '2024-03-14', content: 'Sample comment content...', author: 'Jane Smith' },
    { id: 3, type: 'post', contentId: 5, reportedBy: 'user3@polytechnic.am', reason: 'Harassment', status: 'resolved', date: '2024-03-10', content: 'Sample post content...', author: 'Bob Johnson' }
  ])
  const [contentFilter, setContentFilter] = useState('pending') // 'pending', 'resolved', 'all'
  const [selectedReport, setSelectedReport] = useState(null)
  const [platformDepartments, setPlatformDepartments] = useState([...AVAILABLE_DEPARTMENTS])
  const [platformSubjects, setPlatformSubjects] = useState([...AVAILABLE_SUBJECTS])
  const [platformGroups, setPlatformGroups] = useState([...AVAILABLE_GROUP_NUMBERS])
  const [maintenanceMode, setMaintenanceMode] = useState(false)
  const [systemAnnouncement, setSystemAnnouncement] = useState('')
  const [requireEmailVerification, setRequireEmailVerification] = useState(true)
  const [enableTwoFactor, setEnableTwoFactor] = useState(true)
  const [enableIPBlocking, setEnableIPBlocking] = useState(false)
  const [sessionTimeout, setSessionTimeout] = useState(30)
  const [autoBackup, setAutoBackup] = useState(true)
  
  // System Notifications State
  const [systemNotifications, setSystemNotifications] = useState([
    { id: 1, title: 'System Maintenance', message: 'Scheduled maintenance on March 20, 2024', type: 'info', target: 'all', sent: true, date: '2024-03-15' },
    { id: 2, title: 'New Feature Release', message: 'Check out the new library features!', type: 'announcement', target: 'students', sent: false, date: '2024-03-18' }
  ])
  const [notificationForm, setNotificationForm] = useState({ title: '', message: '', type: 'info', target: 'all' })
  
  // Activity Logs State
  const [activityLogs, setActivityLogs] = useState([
    { id: 1, type: 'user_action', user: 'jackgriffin@polytechnic.am', action: 'Created post', timestamp: '2024-03-18 10:30:00', ip: '192.168.1.1', status: 'success' },
    { id: 2, type: 'admin_action', user: 'admin@polytechnic.am', action: 'Suspended user', timestamp: '2024-03-18 09:15:00', ip: '192.168.1.2', status: 'success' },
    { id: 3, type: 'security', user: 'user@polytechnic.am', action: 'Failed login attempt', timestamp: '2024-03-18 08:45:00', ip: '192.168.1.3', status: 'failed' }
  ])
  const [logFilter, setLogFilter] = useState('all') // 'all', 'user_action', 'admin_action', 'security', 'error'
  
  // System Reports State
  const [systemReports, setSystemReports] = useState([
    { id: 1, type: 'daily', title: 'Daily Activity Report', date: '2024-03-18', data: { newUsers: 12, posts: 45, messages: 234, reports: 3 } },
    { id: 2, type: 'weekly', title: 'Weekly Summary', date: '2024-03-11 to 2024-03-18', data: { newUsers: 89, posts: 312, messages: 1890, reports: 18 } }
  ])
  
  // Admin Settings State
  const [adminSettingsCategory, setAdminSettingsCategory] = useState('account')
  const [adminSelectedSetting, setAdminSelectedSetting] = useState('account')
  const [adminSecuritySubPage, setAdminSecuritySubPage] = useState(null)
  const adminFileInputRef = useRef(null)
  const [adminProfilePhoto, setAdminProfilePhoto] = useState(() => {
    const saved = localStorage.getItem('adminProfilePhoto')
    return saved || '/admin.png'
  })
  
  const handleAdminProfilePhotoChange = useCallback((e) => {
    handlePhotoChange(e.target.files?.[0], setAdminProfilePhoto, true, 'adminProfilePhoto')
  }, [handlePhotoChange])
  
  const adminAccountDataDefault = {
    name: 'Admin',
    surname: 'User',
    email: 'admin@polytechnic.am',
    phoneCountryCode: '+374',
    phone: '',
    department: 'Administration',
    info: 'System Administrator',
    adminRole: 'super_admin',
    adminLevel: 'full_access'
  }
  const [adminAccountData, setAdminAccountData] = useState(() => 
    initStateFromStorage('adminAccountData', adminAccountDataDefault)
  )
  const adminSecuritySettingsDefault = {
    twoFactorAuth: false,
    sessionTimeout: 30,
    requirePasswordChange: false,
    passwordChangeDays: 90,
    ipWhitelist: [],
    loginAlerts: true
  }
  const [adminSecuritySettings, setAdminSecuritySettings] = useState(() => 
    initStateFromStorage('adminSecuritySettings', adminSecuritySettingsDefault)
  )
  const adminPreferencesDefault = {
    language: 'en',
    theme: 'light',
    notifications: true,
    dashboardLayout: 'default'
  }
  const [adminPreferences, setAdminPreferences] = useState(() => 
    initStateFromStorage('adminPreferences', adminPreferencesDefault)
  )
  const adminNotificationSettingsDefault = {
    emailNotifications: true,
    pushNotifications: true,
    userReports: true,
    systemAlerts: true,
    securityAlerts: true,
    userRegistrations: false,
    contentModeration: true,
    systemMaintenance: true,
    quietHours: false,
    quietHoursStart: '22:00',
    quietHoursEnd: '08:00'
  }
  const [adminNotificationSettings, setAdminNotificationSettings] = useState(() => 
    initStateFromStorage('adminNotificationSettings', adminNotificationSettingsDefault)
  )
  const adminPermissionsDefault = {
    canManageUsers: true,
    canManageContent: true,
    canManageSystem: true,
    canViewReports: true,
    canSendNotifications: true,
    canModifySettings: true,
    canAccessLogs: true,
    canManageBackups: true
  }
  const [adminPermissions, setAdminPermissions] = useState(() => 
    initStateFromStorage('adminPermissions', adminPermissionsDefault)
  )
  const [adminPhoneError, setAdminPhoneError] = useState('')
  const [adminSettingsCurrentPassword, setAdminSettingsCurrentPassword] = useState('')
  const [adminSettingsNewPassword, setAdminSettingsNewPassword] = useState('')
  const [adminSettingsConfirmPassword, setAdminSettingsConfirmPassword] = useState('')
  const [showAdminCurrentPassword, setShowAdminCurrentPassword] = useState(false)
  const [showAdminNewPassword, setShowAdminNewPassword] = useState(false)
  const [showAdminConfirmPassword, setShowAdminConfirmPassword] = useState(false)
  const [adminSettingsPasswordError, setAdminSettingsPasswordError] = useState('')
  
  // Auto-save admin settings to localStorage
  useEffect(() => {
    localStorage.setItem('adminAccountData', JSON.stringify(adminAccountData))
  }, [adminAccountData])
  
  useEffect(() => {
    localStorage.setItem('adminSecuritySettings', JSON.stringify(adminSecuritySettings))
  }, [adminSecuritySettings])
  
  useEffect(() => {
    localStorage.setItem('adminPreferences', JSON.stringify(adminPreferences))
  }, [adminPreferences])
  
  useEffect(() => {
    localStorage.setItem('adminNotificationSettings', JSON.stringify(adminNotificationSettings))
  }, [adminNotificationSettings])
  
  useEffect(() => {
    localStorage.setItem('adminPermissions', JSON.stringify(adminPermissions))
  }, [adminPermissions])
  
  // Authentication State
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [userType, setUserType] = useState(() => {
    const saved = localStorage.getItem('userType')
    return saved || USER_TYPES[0]
  })
  const [signInErrors, setSignInErrors] = useState({ email: '', password: '' })
  
  // Save userType to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('userType', userType)
  }, [userType])
  
  // Delete Account State
  const [deleteAccountToken, setDeleteAccountToken] = useState(null)
  const [deleteAccountEmailSent, setDeleteAccountEmailSent] = useState(false)

  // Check for delete account token in URL on mount
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search)
    const deleteToken = urlParams.get('deleteAccount')
    const storedToken = localStorage.getItem('deleteAccountToken')
    const storedEmail = localStorage.getItem('deleteAccountEmail')
    
    if (deleteToken && storedToken && deleteToken === storedToken && storedEmail === accountData.email) {
      // Use setTimeout to avoid synchronous setState in effect
      setTimeout(() => {
        setDeleteAccountToken(deleteToken)
        setDeleteAccountEmailSent(true)
        setCurrentPage(PAGES.DELETE_ACCOUNT_VERIFY)
      }, 0)
      // Clean up URL
      window.history.replaceState({}, document.title, window.location.pathname)
    }
  }, [accountData.email])
  
  // Sign Up State
  const [signUpStep, setSignUpStep] = useState(1) // 1 = email verification, 2 = form
  const [signUpData, setSignUpData] = useState({
    name: '', 
    surname: '',
    email: '', 
    password: '', 
    confirmPassword: ''
  })
  const [signUpEmailVerificationCode, setSignUpEmailVerificationCode] = useState(['', '', '', ''])
  const [signUpEmailVerified, setSignUpEmailVerified] = useState(false)
  const [showSignUpPassword, setShowSignUpPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [signUpUserType, setSignUpUserType] = useState(USER_TYPES[0])
  const [signUpErrors, setSignUpErrors] = useState({ 
    email: '', 
    password: '', 
    confirmPassword: '', 
    code: ''
  })
  const [settingsGroupNumberDropdownOpen, setSettingsGroupNumberDropdownOpen] = useState(false)
  const settingsGroupNumberDropdownRef = useRef(null)
  
  // Forgot Password State
  const [forgotPasswordStep, setForgotPasswordStep] = useState(1)
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState('')
  const [verificationCode, setVerificationCode] = useState(['', '', '', ''])
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false)
  const [forgotPasswordErrors, setForgotPasswordErrors] = useState({
    email: '', 
    code: '', 
    password: '', 
    confirmPassword: ''
  })
  const [generatedCode, setGeneratedCode] = useState('')

  // Memoized Values
  const activeChat = useMemo(() => {
    return chats.find(chat => chat.id === selectedChat)
  }, [chats, selectedChat])

  // Event Handlers - useCallback for optimization
  const handleSignIn = useCallback((e) => {
    e.preventDefault()
    const emailError = validateEmail(email)
    const passwordError = validatePassword(password)
    setSignInErrors({ email: emailError, password: passwordError })
    if (!emailError && !passwordError) {
      // Determine userType based on email or explicit selection
      const isAdmin = userType === 'admin' || 
                     email.toLowerCase().includes('admin') || 
                     email.toLowerCase() === 'admin@polytechnic.am'
      const isProfessor = userType === 'professor' || 
                         email.toLowerCase().includes('prof') || 
                         email.toLowerCase() === 'petrosyan@polytechnic.am'
      
      if (isAdmin) {
        setUserType('admin')
        const adminData = getDefaultAccountData('admin')
        setAccountData({ ...adminData, email: email || adminData.email })
        setProfilePhoto('/costumer-service.png')
        setAdminActiveNav('overview')
      } else if (isProfessor) {
        setUserType('professor')
        const profData = getDefaultAccountData('professor')
        setAccountData({ ...profData, email: email || profData.email })
        setProfilePhoto('/professor.png')
      } else {
        setUserType('student')
        const studentData = getDefaultAccountData('student')
        setAccountData({ ...studentData, email: email || studentData.email })
        setProfilePhoto('/student.png')
      }
      setCurrentPage(PAGES.DASHBOARD)
    }
  }, [email, password, userType])

  // Handle email verification step for sign-up
  const handleSignUpEmailSubmit = useCallback((e) => {
    e.preventDefault()
    const emailError = validateEmail(signUpData.email)
    setSignUpErrors(prev => ({ ...prev, email: emailError }))
    
    if (!emailError) {
      // Generate verification code (same pattern as forgot password)
      const code = generateVerificationCode()
      setGeneratedCode(code)
      setSignUpStep(2) // Move to verification code step
    }
  }, [signUpData.email])

  // Handle verification code verification for sign-up
  const handleSignUpCodeVerification = useCallback(() => {
    const codeString = signUpEmailVerificationCode.join('')
    if (codeString.length !== 4) {
      setSignUpErrors(prev => ({ ...prev, code: VALIDATION_MESSAGES.CODE_INCOMPLETE }))
      return
    }
    if (codeString !== generatedCode) {
      setSignUpErrors(prev => ({ ...prev, code: VALIDATION_MESSAGES.CODE_INVALID }))
      return
    }
    setSignUpErrors(prev => ({ ...prev, code: '' }))
    setSignUpEmailVerified(true)
    setSignUpStep(3) // Move to form step
  }, [signUpEmailVerificationCode, generatedCode])

  const handleSignUp = useCallback((e) => {
    e.preventDefault()
    if (signUpStep === 1) {
      handleSignUpEmailSubmit(e)
      return
    }
    if (signUpStep === 2) {
      handleSignUpCodeVerification()
      return
    }
    
    // Step 3: Final form submission
    const passwordError = validatePassword(signUpData.password)
    const confirmPasswordError = !signUpData.confirmPassword 
      ? VALIDATION_MESSAGES.CONFIRM_PASSWORD_REQUIRED
      : signUpData.password !== signUpData.confirmPassword 
        ? VALIDATION_MESSAGES.PASSWORDS_MISMATCH 
        : ''
    
    setSignUpErrors({
      email: '', 
      password: passwordError, 
      confirmPassword: confirmPasswordError,
      code: ''
    })
    
    const hasNoErrors = !passwordError && !confirmPasswordError && 
      signUpData.name && signUpData.surname && signUpEmailVerified
    
    if (hasNoErrors) {
      // Set accountData based on userType
      const defaultData = getDefaultAccountData(signUpUserType)
      setAccountData({
        ...defaultData,
        name: signUpData.name,
        surname: signUpData.surname,
        email: signUpData.email
      })
      setUserType(signUpUserType)
      if (signUpUserType === 'admin') {
        setProfilePhoto('/costumer-service.png')
        setAdminActiveNav('overview')
      } else if (signUpUserType === 'professor') {
        setProfilePhoto('/professor.png')
      } else {
        setProfilePhoto('/student.png')
      }
      
      alert(`Account created successfully as ${signUpUserType}!`)
      setCurrentPage(PAGES.DASHBOARD)
      setSignUpData({ 
        name: '', 
        surname: '',
        email: '', 
        password: '', 
        confirmPassword: ''
      })
      setSignUpEmailVerificationCode(['', '', '', ''])
      setSignUpEmailVerified(false)
      setSignUpStep(1)
      setSignUpErrors({ 
        email: '', 
        password: '', 
        confirmPassword: '', 
        code: ''
      })
    }
  }, [signUpData, signUpUserType, signUpStep, signUpEmailVerified, handleSignUpEmailSubmit, handleSignUpCodeVerification])

  const createCodeInputHandler = useCallback((setCode, setErrors, codePrefix = 'code') => {
    return (index, value) => {
      if (value.length === VERIFICATION_CODE_LENGTH && /^\d{4}$/.test(value)) {
        setCode(value.split(''))
        document.getElementById(`${codePrefix}-${VERIFICATION_CODE_LENGTH - 1}`)?.focus()
        if (setErrors) {
          setErrors(prev => ({ ...prev, code: '' }))
        }
        return
      }
      if (value.length > 1) {
        value = value.replace(/\D/g, '').slice(-1)
      }
      setCode(prev => {
        const newCode = [...prev]
        newCode[index] = value.replace(/\D/g, '')
        return newCode
      })
      if (value && index < VERIFICATION_CODE_LENGTH - 1) {
        document.getElementById(`${codePrefix}-${index + 1}`)?.focus()
      }
      if (setErrors) {
        setErrors(prev => ({ ...prev, code: '' }))
      }
    }
  }, [])

  const createCodeKeyDownHandler = useCallback((code, codePrefix = 'code') => {
    return (index, e) => {
      if (e.key === 'Backspace' && !code[index] && index > 0) {
        document.getElementById(`${codePrefix}-${index - 1}`)?.focus()
      }
    }
  }, [])

  const handleSignUpCodeInput = useCallback((index, value) => {
    createCodeInputHandler(setSignUpEmailVerificationCode, setSignUpErrors, 'signup-code')(index, value)
  }, [createCodeInputHandler])

  const handleSignUpCodeKeyDown = useCallback((index, e) => {
    createCodeKeyDownHandler(signUpEmailVerificationCode, 'signup-code')(index, e)
  }, [createCodeKeyDownHandler, signUpEmailVerificationCode])

  const handleForgotPasswordEmail = useCallback((e) => {
    e.preventDefault()
    const emailError = validateEmail(forgotPasswordEmail)
    if (emailError) {
      setForgotPasswordErrors(prev => ({ ...prev, email: emailError }))
      return
    }
    const code = generateVerificationCode()
    setGeneratedCode(code)
    // Verification code generated
    setForgotPasswordStep(2)
    setForgotPasswordErrors(prev => ({ ...prev, email: '' }))
  }, [forgotPasswordEmail])

  const handleCodeInput = useCallback((index, value) => {
    createCodeInputHandler(setVerificationCode, setForgotPasswordErrors)(index, value)
  }, [createCodeInputHandler])

  const handleCodeVerification = useCallback((e) => {
    e.preventDefault()
    const enteredCode = verificationCode.join('')
    if (enteredCode.length !== VERIFICATION_CODE_LENGTH) {
      setForgotPasswordErrors(prev => ({ 
        ...prev, 
        code: VALIDATION_MESSAGES.CODE_INCOMPLETE 
      }))
      return
    }
    if (enteredCode !== generatedCode) {
      setForgotPasswordErrors(prev => ({ 
        ...prev, 
        code: VALIDATION_MESSAGES.CODE_INVALID 
      }))
      return
    }
    setForgotPasswordStep(3)
    setForgotPasswordErrors(prev => ({ ...prev, code: '' }))
  }, [verificationCode, generatedCode])

  const handleNewPasswordSubmit = useCallback((e) => {
    e.preventDefault()
    const passwordError = validatePassword(newPassword)
    const confirmPasswordError = !confirmNewPassword 
      ? VALIDATION_MESSAGES.CONFIRM_PASSWORD_REQUIRED
      : newPassword !== confirmNewPassword 
        ? VALIDATION_MESSAGES.PASSWORDS_MISMATCH 
        : ''
    setForgotPasswordErrors(prev => ({ 
      ...prev, 
      password: passwordError, 
      confirmPassword: confirmPasswordError 
    }))
    if (!passwordError && !confirmPasswordError) {
      alert('Password reset successful! You can now sign in with your new password.')
      setCurrentPage(PAGES.SIGNIN)
      setForgotPasswordStep(1)
      setForgotPasswordEmail('')
      setVerificationCode(['', '', '', ''])
      setNewPassword('')
      setConfirmNewPassword('')
      setForgotPasswordErrors({ 
        email: '', 
        code: '', 
        password: '', 
        confirmPassword: '' 
      })
      setGeneratedCode('')
    }
  }, [newPassword, confirmNewPassword])

  const handleCodeKeyDown = useCallback((index, e) => {
    createCodeKeyDownHandler(verificationCode)(index, e)
  }, [createCodeKeyDownHandler, verificationCode])

  // Generate unique message ID
  const generateMessageId = useCallback(() => {
    return Date.now() + Math.random()
  }, [])

  // Format timestamp for date separators (with day/date)
  const formatDateSeparator = useCallback((date) => {
    const now = new Date()
    const messageDate = new Date(date)
    const diffMs = now - messageDate
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffDays === 0) return 'Today'
    if (diffDays === 1) return 'Yesterday'
    if (diffDays < 7) {
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
      return days[messageDate.getDay()]
    }
    return messageDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: messageDate.getFullYear() !== now.getFullYear() ? 'numeric' : undefined })
  }, [])

  // Format time only (HH:MM) for individual messages
  const formatTimeOnly = useCallback((date) => {
    const messageDate = new Date(date)
    const hours = messageDate.getHours()
    const minutes = messageDate.getMinutes()
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
  }, [])

  const handleMessageSend = useCallback(async () => {
    const text = messageInput.trim()
    if ((!text && !messageMedia) || !selectedChat) return

    const messageId = generateMessageId()
    const timestamp = new Date().toISOString()
    
    // Create new message with 'sending' status
    const newMessage = {
      id: messageId,
      text: text,
      sender: 'me',
      time: formatTimeOnly(new Date()),
      timestamp: timestamp,
      status: 'sending'
    }

    // Update chats state to add the message immediately
    setChats(prevChats => {
      const updatedChats = prevChats.map(chat => {
        if (chat.id === selectedChat) {
          return {
            ...chat,
            messages: [...chat.messages, newMessage],
            lastMessage: text,
            time: 'Just now'
          }
        }
        return chat
      })
      return updatedChats
    })

    // Mark as sending
    setSendingMessages(prev => ({ ...prev, [messageId]: 'sending' }))
      setMessageInput('')
      setMessageMedia(null)

    // Simulate sending with status updates
    try {
      // Simulate network delay
      await new Promise(resolve => setTimeout(resolve, 300))
      
      // Simulate occasional network failure (5% chance)
      if (Math.random() < 0.05) {
        throw new Error('Network error')
      }

      // Update to 'sent'
      setSendingMessages(prev => ({ ...prev, [messageId]: 'sent' }))
      setChats(prevChats => {
        return prevChats.map(chat => {
          if (chat.id === selectedChat) {
            return {
              ...chat,
              messages: chat.messages.map(msg => 
                msg.id === messageId ? { ...msg, status: 'sent' } : msg
              )
            }
          }
          return chat
        })
      })

      // Simulate delivery
      await new Promise(resolve => setTimeout(resolve, 500))
      setSendingMessages(prev => ({ ...prev, [messageId]: 'delivered' }))
      setChats(prevChats => {
        return prevChats.map(chat => {
          if (chat.id === selectedChat) {
            return {
              ...chat,
              messages: chat.messages.map(msg => 
                msg.id === messageId ? { ...msg, status: 'delivered' } : msg
              )
            }
          }
          return chat
        })
      })

      // Simulate read (after 1-2 seconds)
      await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 1000))
      setSendingMessages(prev => ({ ...prev, [messageId]: 'read' }))
      setChats(prevChats => {
        return prevChats.map(chat => {
          if (chat.id === selectedChat) {
            return {
              ...chat,
              messages: chat.messages.map(msg => 
                msg.id === messageId ? { ...msg, status: 'read' } : msg
              ),
              read: true
            }
          }
          return chat
        })
      })
    } catch (error) {
      // Handle error
      setSendingMessages(prev => ({ ...prev, [messageId]: 'error' }))
      setChats(prevChats => {
        return prevChats.map(chat => {
          if (chat.id === selectedChat) {
            return {
              ...chat,
              messages: chat.messages.map(msg => 
                msg.id === messageId ? { ...msg, status: 'error' } : msg
              )
            }
          }
          return chat
        })
      })
    }
  }, [messageInput, selectedChat, generateMessageId, formatTimeOnly])

  // Retry sending a failed message
  const handleRetryMessage = useCallback(async (messageId, messageText) => {
    if (!selectedChat) return

    // Update message status to 'sending'
    setChats(prevChats => {
      return prevChats.map(chat => {
        if (chat.id === selectedChat) {
          return {
            ...chat,
            messages: chat.messages.map(msg => 
              msg.id === messageId ? { ...msg, status: 'sending' } : msg
            )
          }
        }
        return chat
      })
    })

    setSendingMessages(prev => ({ ...prev, [messageId]: 'sending' }))

    // Simulate sending with status updates
    try {
      // Simulate network delay
      await new Promise(resolve => setTimeout(resolve, 300))

      // Update to 'sent'
      setSendingMessages(prev => ({ ...prev, [messageId]: 'sent' }))
      setChats(prevChats => {
        return prevChats.map(chat => {
          if (chat.id === selectedChat) {
            return {
              ...chat,
              messages: chat.messages.map(msg => 
                msg.id === messageId ? { ...msg, status: 'sent' } : msg
              )
            }
          }
          return chat
        })
      })

      // Simulate delivery
      await new Promise(resolve => setTimeout(resolve, 500))
      setSendingMessages(prev => ({ ...prev, [messageId]: 'delivered' }))
      setChats(prevChats => {
        return prevChats.map(chat => {
          if (chat.id === selectedChat) {
            return {
              ...chat,
              messages: chat.messages.map(msg => 
                msg.id === messageId ? { ...msg, status: 'delivered' } : msg
              )
            }
          }
          return chat
        })
      })

      // Simulate read (after 1-2 seconds)
      await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 1000))
      setSendingMessages(prev => ({ ...prev, [messageId]: 'read' }))
      setChats(prevChats => {
        return prevChats.map(chat => {
          if (chat.id === selectedChat) {
            return {
              ...chat,
              messages: chat.messages.map(msg => 
                msg.id === messageId ? { ...msg, status: 'read' } : msg
              ),
              read: true
            }
          }
          return chat
        })
      })
    } catch (error) {
      // Handle error
      setSendingMessages(prev => ({ ...prev, [messageId]: 'error' }))
      setChats(prevChats => {
        return prevChats.map(chat => {
          if (chat.id === selectedChat) {
            return {
              ...chat,
              messages: chat.messages.map(msg => 
                msg.id === messageId ? { ...msg, status: 'error' } : msg
              )
            }
          }
          return chat
        })
      })
    }
  }, [selectedChat])

  const handleMessageKeyPress = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleMessageSend()
    }
  }, [handleMessageSend])


  // Common emojis
  const commonEmojis = ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚', '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🤩', '🥳', '😏', '😒', '😞', '😔', '😟', '😕', '🙁', '☹️', '😣', '😖', '😫', '😩', '🥺', '😢', '😭', '😤', '😠', '😡', '🤬', '🤯', '😳', '🥵', '🥶', '😱', '😨', '😰', '😥', '😓', '🤗', '🤔', '🤭', '🤫', '🤥', '😶', '😐', '😑', '😬', '🙄', '😯', '😦', '😧', '😮', '😲', '🥱', '😴', '🤤', '😪', '😵', '🤐', '🥴', '🤢', '🤮', '🤧', '😷', '🤒', '🤕', '🤑', '🤠', '😈', '👿', '👹', '👺', '🤡', '💩', '👻', '💀', '☠️', '👽', '👾', '🤖', '🎃', '😺', '😸', '😹', '😻', '😼', '😽', '🙀', '😿', '😾']

  const handleEmojiClick = useCallback((emoji) => {
    setMessageInput(prev => prev + emoji)
    setShowEmojiPicker(false)
  }, [])

  const handleMessageFileClick = useCallback(() => {
    messageFileInputRef.current?.click()
  }, [])

  const handleMessageFileChange = useCallback((e) => {
    const file = e.target.files?.[0]
    if (file) {
      // Handle file attachment logic here
      // You can add file preview, upload logic, etc.
      setMessageMedia(file)
    }
    // Reset input so same file can be selected again
    e.target.value = ''
  }, [])

  // Close emoji picker when clicking outside
  useEffect(() => {
    if (!showEmojiPicker) return
    const handleClickOutside = (event) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target)) {
        setShowEmojiPicker(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showEmojiPicker])

  // Close chat menu when clicking outside
  useEffect(() => {
    if (!showChatMenu) return
    const handleClickOutside = (event) => {
      if (chatMenuRef.current && !chatMenuRef.current.contains(event.target)) {
        setShowChatMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showChatMenu])

  // Create searchable user list from chats (excluding groups)
  const searchableUsers = useMemo(() => {
    return chats
      .filter(chat => !AVAILABLE_GROUP_NUMBERS.includes(chat.name))
      .map(chat => ({
        id: chat.id,
        name: chat.name,
        avatar: chat.avatar,
        isGroup: false
      }))
  }, [chats])

  // Search users
  useEffect(() => {
    if (!chatSearchQuery.trim()) {
      setSearchResults([])
      setShowSearchResults(false)
      return
    }

    const query = chatSearchQuery.toLowerCase().trim()
    const results = searchableUsers.filter(user => 
      user.name.toLowerCase().includes(query)
    )
    setSearchResults(results)
    setShowSearchResults(results.length > 0)
  }, [chatSearchQuery, searchableUsers])

  // Close search results when clicking outside
  useEffect(() => {
    if (!showSearchResults) return
    const handleClickOutside = (event) => {
      if (searchResultsRef.current && !searchResultsRef.current.contains(event.target)) {
        setShowSearchResults(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showSearchResults])

  // Handle selecting a user from search results
  const handleSelectUserFromSearch = useCallback((userId) => {
    // Check if chat already exists
    const existingChat = chats.find(chat => chat.id === userId)
    if (existingChat) {
      setSelectedChat(userId)
    } else {
      // Create new chat with the user
      const user = searchableUsers.find(u => u.id === userId)
      if (user) {
        const newChat = {
          id: userId,
          name: user.name,
          avatar: user.avatar,
          lastMessage: '',
          time: 'Now',
          unread: false,
          messages: []
        }
        setChats(prevChats => [...prevChats, newChat])
        setSelectedChat(userId)
      }
    }
    setChatSearchQuery('')
    setShowSearchResults(false)
  }, [chats, searchableUsers])


  // Filter chats based on selected filter
  const filteredChats = useMemo(() => {
    let filtered = chats

    switch (chatFilter) {
      case 'Unread':
        filtered = chats.filter(chat => chat.unread)
        break
      case 'Groups':
        filtered = chats.filter(chat => AVAILABLE_GROUP_NUMBERS.includes(chat.name))
        break
      case 'Archived':
        filtered = chats.filter(chat => archivedChats.has(chat.id))
        break
      case 'All':
      default:
        filtered = chats.filter(chat => !archivedChats.has(chat.id))
        break
    }

    // Sort: pinned first, then by time
    return filtered.sort((a, b) => {
      const aPinned = pinnedChats.has(a.id)
      const bPinned = pinnedChats.has(b.id)
      if (aPinned && !bPinned) return -1
      if (!aPinned && bPinned) return 1
      return 0
    })
  }, [chats, chatFilter, archivedChats, pinnedChats])

  // Chat menu handlers
  const handlePinChat = useCallback(() => {
    if (!selectedChat) return
    setPinnedChats(prev => {
      const newSet = new Set(prev)
      if (newSet.has(selectedChat)) {
        newSet.delete(selectedChat)
      } else {
        newSet.add(selectedChat)
      }
      return newSet
    })
    setShowChatMenu(false)
  }, [selectedChat])

  const handleDeleteChat = useCallback(() => {
    if (!selectedChat) return
    setChats(prevChats => {
      const remainingChats = prevChats.filter(chat => chat.id !== selectedChat)
      // Select first available chat or null
      if (remainingChats.length > 0) {
        setSelectedChat(remainingChats[0].id)
      } else {
        setSelectedChat(null)
      }
      return remainingChats
    })
    setArchivedChats(prev => {
      const newSet = new Set(prev)
      newSet.delete(selectedChat)
      return newSet
    })
    setShowChatMenu(false)
  }, [selectedChat])

  const handleMuteChat = useCallback(() => {
    if (!selectedChat) return
    setMutedChats(prev => {
      const newSet = new Set(prev)
      if (newSet.has(selectedChat)) {
        newSet.delete(selectedChat)
        alert('Chat unmuted')
      } else {
        newSet.add(selectedChat)
        alert('Chat muted')
      }
      return newSet
    })
    setShowChatMenu(false)
  }, [selectedChat])

  const handleArchiveChat = useCallback(() => {
    if (!selectedChat) return
    setArchivedChats(prev => {
      const newSet = new Set(prev)
      if (newSet.has(selectedChat)) {
        newSet.delete(selectedChat)
      } else {
        newSet.add(selectedChat)
      }
      return newSet
    })
    // If archiving, switch to All filter if currently on Archived
    if (!archivedChats.has(selectedChat) && chatFilter === 'Archived') {
      setChatFilter('All')
    }
    setShowChatMenu(false)
  }, [selectedChat, archivedChats, chatFilter])

  const handleBlockUser = useCallback(() => {
    if (!selectedChat || !activeChat) return
    
    // Find user email from searchableUsers, followersList, or followingList
    const findUserEmail = () => {
      // Check searchableUsers first
      const searchableUser = searchableUsers.find(u => u.name === activeChat.name)
      if (searchableUser) {
        // Try to find email from followers or following
        const userFromList = [...followersList, ...followingList].find(u => 
          `${u.name} ${u.surname}` === activeChat.name || u.name === activeChat.name
        )
        return userFromList?.email || `${activeChat.name.toLowerCase().replace(/\s+/g, '.')}@polytechnic.am`
      }
      return `${activeChat.name.toLowerCase().replace(/\s+/g, '.')}@polytechnic.am`
    }
    
    const userEmail = findUserEmail()
    
    // Check if user is already blocked
    const isBlocked = blockedUsers.some(user => 
      user.name === activeChat.name || 
      user.email === userEmail
    )
    
    if (isBlocked) {
      // Unblock user
      const userToUnblock = blockedUsers.find(user => 
        user.name === activeChat.name || 
        user.email === userEmail
      )
      if (userToUnblock) {
        setBlockedUsers(prev => prev.filter(u => u.id !== userToUnblock.id))
        alert(`${activeChat.name} has been unblocked`)
      }
    } else {
      // Block user
      const newBlockedUser = {
        id: Date.now(),
        name: activeChat.name,
        email: userEmail,
        blockedDate: new Date().toISOString().split('T')[0]
      }
      setBlockedUsers(prev => [...prev, newBlockedUser])
      alert(`${activeChat.name} has been blocked`)
    }
    setShowChatMenu(false)
  }, [selectedChat, activeChat, blockedUsers, searchableUsers, followersList, followingList])

  // Auto-scroll to bottom when new messages arrive
  const scrollToBottom = useCallback(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [chats, selectedChat, scrollToBottom])

  // Simulate typing indicator
  useEffect(() => {
    if (!selectedChat) return

    // Randomly trigger typing indicator
    const typingInterval = setInterval(() => {
      if (Math.random() > 0.7) { // 30% chance
        setIsTyping(prev => ({ ...prev, [selectedChat]: true }))
        
        // Stop typing after 2-4 seconds
        setTimeout(() => {
          setIsTyping(prev => ({ ...prev, [selectedChat]: false }))
        }, 2000 + Math.random() * 2000)
      }
    }, 10000) // Check every 10 seconds

    return () => clearInterval(typingInterval)
  }, [selectedChat])

  // Effects
  // Removed dropdown click-outside handlers for sign-up form (no longer needed)

  useEffect(() => {
    if (!settingsGroupNumberDropdownOpen) return
    const handleClickOutside = (event) => {
      if (settingsGroupNumberDropdownRef.current && !settingsGroupNumberDropdownRef.current.contains(event.target)) {
        setSettingsGroupNumberDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [settingsGroupNumberDropdownOpen])

  // Prevent body scroll when modals are open
  useEffect(() => {
    if (showFollowersModal || showFollowingModal) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [showFollowersModal, showFollowingModal])

  // Handle Escape key to close modals
  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        if (showFollowersModal) {
          setShowFollowersModal(false)
        }
        if (showFollowingModal) {
          setShowFollowingModal(false)
        }
      }
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [showFollowersModal, showFollowingModal])

  // Handle account deletion
  const handleDeleteAccount = useCallback(() => {
    // Clear all local storage
    localStorage.clear()
    // Reset all state
    setAccountData({
      name: 'Jack',
      surname: 'Griffin',
      email: 'jackgriffin@polytechnic.am',
      phoneCountryCode: '+374',
      phone: '77998844',
      groupId: 'IT 755',
      info: 'Bachelor: Computer Science'
    })
    setProfilePhoto('/student.png')
    setPreferences({ language: 'en', theme: 'light' })
    setPrivacySettings({
      profileVisibility: 'followers',
      showEmail: false,
      showPhone: false,
      allowFollowerRequests: true,
      whoCanSeeMyPosts: 'followers',
      showOnlineStatus: true,
      showReadReceipts: true
    })
    setDeleteAccountToken(null)
    setDeleteAccountEmailSent(false)
    setCurrentPage(PAGES.SIGNIN)
    alert('Account deleted successfully. You have been signed out.')
  }, [])

  // Get the user data to display (either current user or viewed user)
  const displayedUser = useMemo(() => {
    if (!viewingUserId) {
      return {
        ...accountData,
        avatar: profilePhoto,
        posts: userPosts,
        followers: profileFollowers,
        following: profileFollowing,
        postsCount: profilePosts
      }
    }
    
    // Find user in followers or following list
    const user = [...followersList, ...followingList].find(u => u.id === viewingUserId)
    if (user) {
      return {
        name: user.name,
        surname: user.surname,
        email: user.email,
        groupId: user.groupId,
        phone: '',
        phoneCountryCode: '+374',
        info: '',
        avatar: user.avatar,
        posts: [],
        followers: 0,
        following: 0,
        postsCount: 0
      }
    }
    return {
      ...accountData,
      avatar: profilePhoto,
      posts: userPosts,
      followers: profileFollowers,
      following: profileFollowing,
      postsCount: profilePosts
    }
  }, [viewingUserId, accountData, profilePhoto, userPosts, profileFollowers, profileFollowing, profilePosts, followersList, followingList])

  // Render Dashboard
  if (currentPage === PAGES.DASHBOARD) {
    // Render Admin Dashboard
    if (userType === 'admin') {
      // Handler functions
      const handleArchiveUser = (userId) => {
        if (window.confirm('Are you sure you want to archive this user? They will be moved to archived accounts.')) {
          setAdminUsers(prev => prev.map(user => 
            user.id === userId ? { ...user, archived: true } : user
          ))
        }
      }

      const handleUnarchiveUser = (userId) => {
        setAdminUsers(prev => prev.map(user => 
          user.id === userId ? { ...user, archived: false } : user
        ))
      }

      const handleGraduateUser = (userId) => {
        setSelectedUser(adminUsers.find(u => u.id === userId))
        setShowGraduationModal(true)
      }

      const handleSetGraduationDate = () => {
        if (selectedUser && graduationDate) {
          setAdminUsers(prev => prev.map(user => 
            user.id === selectedUser.id 
              ? { ...user, graduationDate, archived: true } 
              : user
          ))
          setShowGraduationModal(false)
          setGraduationDate('')
          setSelectedUser(null)
        }
      }

      const handleSuspendUser = (userId) => {
        setAdminUsers(prev => prev.map(user => 
          user.id === userId ? { ...user, status: 'suspended' } : user
        ))
      }

      const handleActivateUser = (userId) => {
        setAdminUsers(prev => prev.map(user => 
          user.id === userId ? { ...user, status: 'active' } : user
        ))
      }

      const handleVerifyUser = (userId) => {
        setAdminUsers(prev => prev.map(user => 
          user.id === userId ? { ...user, verified: true } : user
        ))
      }

      const handleResolveReport = (reportId) => {
        setReportedContent(prev => prev.map(report => 
          report.id === reportId ? { ...report, status: 'resolved' } : report
        ))
      }

      const handleRemoveContent = (reportId) => {
        if (window.confirm('Are you sure you want to remove this content? This action cannot be undone.')) {
          const report = reportedContent.find(r => r.id === reportId)
          // In a real app, this would remove the actual content
          setReportedContent(prev => prev.map(r => 
            r.id === reportId ? { ...r, status: 'resolved' } : r
          ))
        }
      }

      const handleApproveContent = (reportId) => {
        setReportedContent(prev => prev.map(report => 
          report.id === reportId ? { ...report, status: 'resolved' } : report
        ))
      }

      const filteredUsers = adminUsers.filter(user => {
        if (userFilter === 'all') return !user.archived
        if (userFilter === 'student') return user.type === 'student' && !user.archived
        if (userFilter === 'professor') return user.type === 'professor' && !user.archived
        if (userFilter === 'active') return user.status === 'active' && !user.archived
        if (userFilter === 'suspended') return user.status === 'suspended' && !user.archived
        if (userFilter === 'unverified') return !user.verified && !user.archived
        if (userFilter === 'archived') return user.archived
        if (userFilter === 'graduated') return user.graduationDate !== null
        return true
      }).filter(user => {
        if (!userSearchQuery) return true
        const query = userSearchQuery.toLowerCase()
        return user.name.toLowerCase().includes(query) || 
               user.surname.toLowerCase().includes(query) ||
               user.email.toLowerCase().includes(query) ||
               user.groupId.toLowerCase().includes(query)
      })
      
      const filteredReports = reportedContent.filter(report => {
        if (contentFilter === 'all') return true
        return report.status === contentFilter
      })
      
      const getAdminNavIcon = (nav) => {
        const iconMap = {
          overview: 'home',
          notifications: 'bell',
          users: 'user',
          reported_content: 'report',
          reports_logs: 'list-check',
          system_settings: 'globe',
          settings: 'settings'
        }
        return iconMap[nav] || 'settings'
      }
      
      return (
        <div className="dashboard-app admin-dashboard">
          <header className="dashboard-header">
            <div className="dashboard-header-content">
              <div className="dashboard-logo-container">
                <button 
                  className="logo-button" 
                  onClick={() => setAdminActiveNav('overview')}
                  aria-label="Go to admin dashboard"
                >
                  <img src="/Polytech_Logo.png" alt="NPUA Logo" className="logo-image" />
                </button>
                <span className="admin-badge">Admin Panel</span>
              </div>
              <div className="search-container">
                <div className="search-input-wrapper">
                  <img src="/search.svg" alt="Search" className="search-icon" />
                  <input 
                    type="text" 
                    placeholder="Search..." 
                    className="search-input"
                    aria-label="Search"
                  />
                </div>
              </div>
              <nav className="nav-icons" aria-label="Admin navigation">
                {ADMIN_NAV_ITEMS.map(nav => (
                  <button 
                    key={nav} 
                    className={`nav-icon ${adminActiveNav === nav ? 'active' : ''}`} 
                    onClick={() => setAdminActiveNav(nav)} 
                    aria-label={nav.replace('_', ' ')}
                    aria-current={adminActiveNav === nav ? 'page' : undefined}
                    title={nav.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                  >
                    <img 
                      src={`/${getAdminNavIcon(nav)}.svg`} 
                      alt={nav.replace('_', ' ')} 
                      width="28" 
                      height="28" 
                    />
                  </button>
                ))}
                <button 
                  className="nav-icon theme-toggle-btn" 
                  disabled
                  style={{ cursor: 'default', opacity: 0.5 }}
                  aria-label="Theme toggle (disabled)"
                >
                    <img src="/brightness.svg" alt="Light mode" width="28" height="28" />
                </button>
                <button 
                  className="nav-icon logout-btn" 
                  onClick={() => { 
                    setCurrentPage(PAGES.SIGNIN)
                    setEmail('')
                    setPassword('')
                  }} 
                  aria-label="Logout"
                >
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                    <path d="M17 7L15.59 8.41L18.17 11H8V13H18.17L15.59 15.59L17 17L22 12L17 7ZM4 5H12V3H4C2.9 3 2 3.9 2 5V19C2 20.1 2.9 21 4 21H12V19H4V5Z" fill="white"/>
                  </svg>
                </button>
              </nav>
            </div>
          </header>
          <div className="admin-container">
            <main className="admin-main">
              {adminActiveNav === 'overview' && (
                <div className="admin-section">
                  <h2 className="admin-section-title">Overview & Statistics</h2>
                  
                  {/* Key Statistics */}
                  <div className="admin-stats-grid">
                    <div className="admin-stat-card">
                      <div className="stat-icon user-icon">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                          <path d="M16 7C16 9.20914 14.2091 11 12 11C9.79086 11 8 9.20914 8 7C8 4.79086 9.79086 3 12 3C14.2091 3 16 4.79086 16 7Z" fill="currentColor"/>
                          <path d="M12 14C8.13401 14 5 17.134 5 21H19C19 17.134 15.866 14 12 14Z" fill="currentColor"/>
                        </svg>
                      </div>
                      <div className="stat-content">
                        <h3>{adminUsers.filter(u => !u.archived).length}</h3>
                        <p>Total Users</p>
                        <span className="stat-detail">{adminUsers.filter(u => u.type === 'student' && !u.archived).length} students, {adminUsers.filter(u => u.type === 'professor' && !u.archived).length} professors</span>
                      </div>
                    </div>
                    
                    <div className="admin-stat-card">
                      <div className="stat-icon active-icon">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                          <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" fill="currentColor"/>
                        </svg>
                      </div>
                      <div className="stat-content">
                        <h3>{adminUsers.filter(u => u.status === 'active' && !u.archived).length}</h3>
                        <p>Active Users</p>
                        <span className="stat-detail">{adminUsers.filter(u => u.status === 'suspended' && !u.archived).length} suspended</span>
                      </div>
                    </div>
                    
                    <div className="admin-stat-card">
                      <div className="stat-icon report-icon">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" fill="currentColor"/>
                        </svg>
                      </div>
                      <div className="stat-content">
                        <h3>{reportedContent.filter(r => r.status === 'pending').length}</h3>
                        <p>Pending Reports</p>
                        <span className="stat-detail">{reportedContent.length} total reports</span>
                      </div>
                    </div>
                    
                    <div className="admin-stat-card">
                      <div className="stat-icon resource-icon">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                          <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z" fill="currentColor"/>
                        </svg>
                      </div>
                      <div className="stat-content">
                        <h3>{posts.length + userPosts.length}</h3>
                        <p>Total Posts</p>
                        <span className="stat-detail">{posts.length} feed posts, {userPosts.length} user posts</span>
                      </div>
                    </div>
                    
                    <div className="admin-stat-card">
                      <div className="stat-icon resource-icon">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                          <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z" fill="currentColor"/>
                        </svg>
                  </div>
                      <div className="stat-content">
                        <h3>{chats.length}</h3>
                        <p>Active Chats</p>
                        <span className="stat-detail">{chats.filter(c => c.unread).length} with unread messages</span>
                      </div>
                    </div>
                    
                    <div className="admin-stat-card">
                      <div className="stat-icon resource-icon">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" fill="currentColor"/>
                        </svg>
                      </div>
                      <div className="stat-content">
                        <h3>{adminUsers.filter(u => u.verified && !u.archived).length}</h3>
                        <p>Verified Users</p>
                        <span className="stat-detail">{adminUsers.filter(u => !u.verified && !u.archived).length} unverified</span>
                      </div>
                    </div>
                  </div>
                  
                  {/* Activity Statistics */}
                  <div className="admin-activity-stats" style={{ marginTop: '2rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                    <div className="admin-stat-card" style={{ padding: '1.5rem' }}>
                      <h3 style={{ marginTop: 0, marginBottom: '1rem' }}>User Activity (Last 7 Days)</h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>New Registrations</span>
                          <strong style={{ marginLeft: '1rem' }}>23</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>Posts Created</span>
                          <strong style={{ marginLeft: '1rem' }}>156</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>Messages Sent</span>
                          <strong style={{ marginLeft: '1rem' }}>1,234</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>Content Reports</span>
                          <strong style={{ marginLeft: '1rem' }}>8</strong>
                        </div>
                      </div>
                    </div>
                    
                    <div className="admin-stat-card" style={{ padding: '1.5rem' }}>
                      <h3 style={{ marginTop: 0, marginBottom: '1rem' }}>System Health</h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>Server Status</span>
                          <span style={{ color: '#4caf50', fontWeight: '600', marginLeft: '1rem' }}>● Online</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>Database Status</span>
                          <span style={{ color: '#4caf50', fontWeight: '600', marginLeft: '1rem' }}>● Healthy</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>Active Sessions</span>
                          <strong style={{ marginLeft: '1rem' }}>342</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>Storage Used</span>
                          <strong style={{ marginLeft: '1rem' }}>2.4 GB / 10 GB</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {/* Recent Activity */}
                  <div className="admin-recent-activity" style={{ marginTop: '2rem' }}>
                    <h3>Recent Activity</h3>
                    <div className="activity-list">
                      {activityLogs.slice(0, 5).map(log => (
                        <div key={log.id} className="activity-item">
                        <div className="activity-icon">
                            {log.type === 'user_action' && (
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                            <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" fill="currentColor"/>
                          </svg>
                            )}
                            {log.type === 'admin_action' && (
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" fill="currentColor"/>
                          </svg>
                            )}
                            {log.type === 'security' && (
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z" fill="currentColor"/>
                          </svg>
                            )}
                        </div>
                        <div className="activity-content">
                            <p><strong>{log.action}:</strong> {log.user}</p>
                            <span className="activity-time">{log.timestamp}</span>
                        </div>
                      </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              
              {adminActiveNav === 'users' && (
                <div className="admin-section">
                  <h2 className="admin-section-title">User Management</h2>
                  <div className="admin-toolbar">
                    <div className="admin-search">
                      <img src="/search.svg" alt="Search" className="search-icon" />
                      <input
                        type="text"
                        placeholder="Search users..."
                        value={userSearchQuery}
                        onChange={(e) => setUserSearchQuery(e.target.value)}
                        className="admin-search-input"
                      />
                    </div>
                    <div className="admin-filters">
                      {['all', 'student', 'professor', 'active', 'suspended', 'unverified', 'archived', 'graduated'].map(filter => (
                        <button
                          key={filter}
                          className={`admin-filter-btn ${userFilter === filter ? 'active' : ''}`}
                          onClick={() => setUserFilter(filter)}
                        >
                          {filter.charAt(0).toUpperCase() + filter.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="admin-table-container">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Email</th>
                          <th>Type</th>
                          <th>Group/Department</th>
                          <th>Status</th>
                          <th>Verified</th>
                          <th>Graduation Date</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredUsers.map(user => (
                          <tr key={user.id}>
                            <td>{user.name} {user.surname}</td>
                            <td>{user.email}</td>
                            <td><span className={`user-type-badge ${user.type}`}>{user.type}</span></td>
                            <td>{user.groupId}</td>
                            <td>
                              <span className={`status-badge ${user.status}`}>{user.status}</span>
                              {user.archived && <span className="status-badge archived" style={{ marginLeft: '0.5rem' }}>Archived</span>}
                            </td>
                            <td>
                              {user.verified ? (
                                <span style={{ color: '#4caf50' }}>Yes</span>
                              ) : (
                                <span style={{ color: '#f44336' }}>No</span>
                              )}
                            </td>
                            <td>{user.graduationDate || '-'}</td>
                            <td>
                              <div className="admin-actions">
                                {user.type === 'student' && !user.archived && !user.graduationDate && (
                                  <button className="action-btn graduate-btn" onClick={() => handleGraduateUser(user.id)}>Graduate</button>
                                )}
                                {!user.archived && (
                                  <button className="action-btn archive-btn" onClick={() => handleArchiveUser(user.id)}>Archive</button>
                                )}
                                {user.archived && (
                                  <button className="action-btn unarchive-btn" onClick={() => handleUnarchiveUser(user.id)}>Unarchive</button>
                                )}
                                {user.status === 'active' ? (
                                  <button className="action-btn suspend-btn" onClick={() => handleSuspendUser(user.id)}>Suspend</button>
                                ) : (
                                  <button className="action-btn activate-btn" onClick={() => handleActivateUser(user.id)}>Activate</button>
                                )}
                                {!user.verified && (
                                  <button className="action-btn verify-btn" onClick={() => handleVerifyUser(user.id)}>Verify</button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              
              {adminActiveNav === 'reported_content' && (
                <div className="admin-section">
                  <h2 className="admin-section-title">Reported Content Management</h2>
                  <div className="admin-toolbar">
                    <div className="admin-filters">
                      {['pending', 'resolved', 'all'].map(filter => (
                        <button
                          key={filter}
                          className={`admin-filter-btn ${contentFilter === filter ? 'active' : ''}`}
                          onClick={() => setContentFilter(filter)}
                        >
                          {filter.charAt(0).toUpperCase() + filter.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="reports-list">
                    {filteredReports.length === 0 ? (
                      <div className="admin-empty-state">
                        <p>No reports found</p>
                      </div>
                    ) : (
                      filteredReports.map(report => (
                      <div key={report.id} className="report-card">
                        <div className="report-header">
                            <span className={`report-type ${report.type}`}>{report.type.toUpperCase()}</span>
                            <span className={`report-status ${report.status}`}>{report.status.toUpperCase()}</span>
                        </div>
                        <div className="report-content">
                            <p><strong>Content ID:</strong> #{report.contentId}</p>
                          <p><strong>Author:</strong> {report.author}</p>
                          <p><strong>Reported by:</strong> {report.reportedBy}</p>
                          <p><strong>Reason:</strong> {report.reason}</p>
                          <p><strong>Date:</strong> {report.date}</p>
                            {report.content && (
                              <div className="report-preview" style={{ marginTop: '1rem', padding: '1rem', background: '#f5f5f5', borderRadius: '8px' }}>
                                <p><strong>Content Preview:</strong></p>
                                <p className="report-content-text" style={{ marginTop: '0.5rem' }}>{report.content}</p>
                              </div>
                            )}
                        </div>
                        <div className="report-actions">
                            <button className="action-btn view-btn" onClick={() => {
                              setSelectedReport(report)
                              alert(`Viewing details for ${report.type} #${report.contentId}`)
                            }}>View Details</button>
                          {report.status === 'pending' && (
                              <>
                                <button 
                                  className="action-btn remove-btn" 
                                  onClick={() => {
                                    if (window.confirm('Are you sure you want to remove this content? This action cannot be undone.')) {
                                      handleRemoveContent(report.id)
                                      alert('Content removed')
                                    }
                                  }}
                                >
                                  Remove Content
                                </button>
                                <button 
                                  className="action-btn approve-btn" 
                                  onClick={() => {
                                    handleApproveContent(report.id)
                                    alert('Content approved - report resolved')
                                  }}
                                >
                                  Approve Content
                                </button>
                                <button 
                                  className="action-btn resolve-btn" 
                                  onClick={() => {
                                    handleResolveReport(report.id)
                                    alert('Report resolved')
                                  }}
                                >
                                  Dismiss Report
                                </button>
                              </>
                          )}
                        </div>
                      </div>
                      ))
                    )}
                  </div>
                </div>
              )}
              
              {adminActiveNav === 'system_settings' && (
                <div className="admin-section">
                  <h2 className="admin-section-title">System Settings</h2>
                  
                  {/* System Configuration */}
                  <div className="config-section" style={{ marginBottom: '2rem' }}>
                    <h3>System Configuration</h3>
                    
                    <div className="config-item" style={{ marginBottom: '1.5rem' }}>
                      <label className="config-toggle">
                        <input
                          type="checkbox"
                          checked={maintenanceMode}
                          onChange={(e) => {
                            setMaintenanceMode(e.target.checked)
                            alert(e.target.checked ? 'Maintenance mode enabled' : 'Maintenance mode disabled')
                          }}
                        />
                        <span className="toggle-slider"></span>
                        <span>Enable Maintenance Mode</span>
                      </label>
                      <p style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#666' }}>
                        When enabled, only admins can access the platform
                      </p>
                  </div>
                  
                    <div className="form-field" style={{ marginBottom: '1.5rem' }}>
                      <label htmlFor="system-announcement" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>System Announcement</label>
                    <textarea
                        id="system-announcement"
                      className="config-textarea"
                      placeholder="Enter system-wide announcement..."
                      value={systemAnnouncement}
                      onChange={(e) => setSystemAnnouncement(e.target.value)}
                      rows="4"
                    />
                      <button 
                        className="action-btn save-btn" 
                        style={{ marginTop: '0.5rem' }}
                        onClick={() => {
                          if (systemAnnouncement.trim()) {
                            alert('System announcement saved!')
                          } else {
                            alert('Please enter an announcement')
                          }
                        }}
                      >
                        Save Announcement
                      </button>
                    </div>
                  </div>
                  
                  {/* Platform Data Management */}
                  <div className="config-section" style={{ marginBottom: '2rem' }}>
                    <h3>Platform Data Management</h3>
                    
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
                      {/* Departments */}
                      <div>
                        <h4>Departments</h4>
                    <div className="config-list">
                      {platformDepartments.map((dept, idx) => (
                        <div key={idx} className="config-list-item">
                          <span>{dept}</span>
                          <button className="action-btn remove-btn small" onClick={() => {
                                if (window.confirm(`Remove department "${dept}"?`)) {
                            setPlatformDepartments(platformDepartments.filter(d => d !== dept))
                                }
                          }}>Remove</button>
                        </div>
                      ))}
                      <div className="config-add-item">
                        <input 
                          type="text" 
                          placeholder="Add new department..." 
                          className="config-input" 
                          id="new-dept"
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              const input = e.target
                              const value = input.value.trim()
                              if (value) {
                                if (platformDepartments.includes(value)) {
                                  alert('This department already exists!')
                                  return
                                }
                                setPlatformDepartments([...platformDepartments, value])
                                input.value = ''
                                alert('Department added!')
                              }
                            }
                          }}
                        />
                        <button className="action-btn add-btn" onClick={() => {
                          const input = document.getElementById('new-dept')
                          const value = input.value.trim()
                          if (value) {
                            if (platformDepartments.includes(value)) {
                              alert('This department already exists!')
                              return
                            }
                            setPlatformDepartments([...platformDepartments, value])
                            input.value = ''
                            alert('Department added!')
                          } else {
                            alert('Please enter a department name')
                          }
                        }}>Add</button>
                      </div>
                    </div>
                  </div>
                  
                      {/* Subjects */}
                      <div>
                        <h4>Subjects</h4>
                    <div className="config-list">
                      {platformSubjects.map((subject, idx) => (
                        <div key={idx} className="config-list-item">
                          <span>{subject}</span>
                          <button className="action-btn remove-btn small" onClick={() => {
                                if (window.confirm(`Remove subject "${subject}"?`)) {
                            setPlatformSubjects(platformSubjects.filter(s => s !== subject))
                                }
                          }}>Remove</button>
                        </div>
                      ))}
                      {/* ============================================
                          STUDENT 2: LINES 2617-5232
                          App.jsx: Lines 2617-5232 (2,616 lines)
                          App.css: Lines 1839-3676 (1,838 lines)
                          Includes: Admin Dashboard (continuation), Notifications, Settings (partial)
                          ============================================ */}
                      <div className="config-add-item">
                        <input 
                          type="text" 
                          placeholder="Add new subject..." 
                          className="config-input" 
                          id="new-subject"
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              const input = e.target
                              const value = input.value.trim()
                              if (value) {
                                if (platformSubjects.includes(value)) {
                                  alert('This subject already exists!')
                                  return
                                }
                                setPlatformSubjects([...platformSubjects, value])
                                input.value = ''
                                alert('Subject added!')
                              }
                            }
                          }}
                        />
                        <button className="action-btn add-btn" onClick={() => {
                          const input = document.getElementById('new-subject')
                          const value = input.value.trim()
                          if (value) {
                            if (platformSubjects.includes(value)) {
                              alert('This subject already exists!')
                              return
                            }
                            setPlatformSubjects([...platformSubjects, value])
                            input.value = ''
                            alert('Subject added!')
                          } else {
                            alert('Please enter a subject name')
                          }
                        }}>Add</button>
                      </div>
                    </div>
                  </div>
                  
                      {/* Group Numbers */}
                      <div>
                        <h4>Group Numbers</h4>
                    <div className="config-list">
                      {platformGroups.map((group, idx) => (
                        <div key={idx} className="config-list-item">
                          <span>{group}</span>
                          <button className="action-btn remove-btn small" onClick={() => {
                                if (window.confirm(`Remove group "${group}"?`)) {
                            setPlatformGroups(platformGroups.filter(g => g !== group))
                                }
                          }}>Remove</button>
                        </div>
                      ))}
                      <div className="config-add-item">
                        <input 
                          type="text" 
                          placeholder="Add new group..." 
                          className="config-input" 
                          id="new-group"
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              const input = e.target
                              const value = input.value.trim()
                              if (value) {
                                if (platformGroups.includes(value)) {
                                  alert('This group already exists!')
                                  return
                                }
                                setPlatformGroups([...platformGroups, value])
                                input.value = ''
                                alert('Group added!')
                              }
                            }
                          }}
                        />
                        <button className="action-btn add-btn" onClick={() => {
                          const input = document.getElementById('new-group')
                          const value = input.value.trim()
                          if (value) {
                            if (platformGroups.includes(value)) {
                              alert('This group already exists!')
                              return
                            }
                            setPlatformGroups([...platformGroups, value])
                            input.value = ''
                            alert('Group added!')
                          } else {
                            alert('Please enter a group name')
                          }
                        }}>Add</button>
                      </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {/* Security Settings */}
                  <div className="config-section" style={{ marginBottom: '2rem' }}>
                    <h3>Security Settings</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div className="config-item">
                        <label className="config-toggle">
                          <input 
                            type="checkbox" 
                            checked={requireEmailVerification}
                            onChange={(e) => {
                              setRequireEmailVerification(e.target.checked)
                              alert(e.target.checked ? 'Email verification required' : 'Email verification optional')
                            }}
                          />
                          <span className="toggle-slider"></span>
                          <span>Require Email Verification</span>
                        </label>
                      </div>
                      <div className="config-item">
                        <label className="config-toggle">
                          <input 
                            type="checkbox" 
                            checked={enableTwoFactor}
                            onChange={(e) => {
                              setEnableTwoFactor(e.target.checked)
                              alert(e.target.checked ? 'Two-factor authentication enabled' : 'Two-factor authentication disabled')
                            }}
                          />
                          <span className="toggle-slider"></span>
                          <span>Enable Two-Factor Authentication (Optional)</span>
                        </label>
                      </div>
                      <div className="config-item">
                        <label className="config-toggle">
                          <input 
                            type="checkbox" 
                            checked={enableIPBlocking}
                            onChange={(e) => {
                              setEnableIPBlocking(e.target.checked)
                              alert(e.target.checked ? 'IP blocking enabled' : 'IP blocking disabled')
                            }}
                          />
                          <span className="toggle-slider"></span>
                          <span>Enable IP Blocking</span>
                        </label>
                      </div>
                      <div className="form-field">
                        <label htmlFor="session-timeout" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Session Timeout (minutes)</label>
                        <input
                          type="number"
                          id="session-timeout"
                          className="form-input"
                          value={sessionTimeout}
                          onChange={(e) => {
                            const value = parseInt(e.target.value) || 30
                            if (value >= 5 && value <= 1440) {
                              setSessionTimeout(value)
                            }
                          }}
                          min="5"
                          max="1440"
                        />
                        <p style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#666' }}>
                          Session will timeout after {sessionTimeout} minutes of inactivity
                        </p>
                      </div>
                    </div>
                  </div>
                  
                  {/* Backup & Recovery */}
                  <div className="config-section" style={{ marginBottom: '2rem' }}>
                    <h3>Backup & Recovery</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong>Last Backup:</strong> 2024-03-18 02:00 AM
                        </div>
                        <button className="action-btn view-btn" onClick={() => alert('Creating backup...')}>
                          Create Backup Now
                        </button>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong>Auto Backup:</strong> Daily at 2:00 AM
                        </div>
                        <label className="config-toggle">
                          <input 
                            type="checkbox" 
                            checked={autoBackup}
                            onChange={(e) => {
                              setAutoBackup(e.target.checked)
                              alert(e.target.checked ? 'Auto backup enabled' : 'Auto backup disabled')
                            }}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <button className="action-btn remove-btn" onClick={() => {
                        if (window.confirm('Are you sure you want to restore from the last backup? This will overwrite current data.')) {
                          alert('Restore functionality would be implemented here')
                        }
                      }}>
                        Restore from Backup
                      </button>
                    </div>
                  </div>
                </div>
              )}
              
              {adminActiveNav === 'reports_logs' && (
                <div className="admin-section">
                  <h2 className="admin-section-title">Reports & Logs</h2>
                  
                  {/* Activity Logs */}
                  <div style={{ marginBottom: '2rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                      <h3>Activity Logs</h3>
                      <div className="admin-filters">
                        {['all', 'user_action', 'admin_action', 'security', 'error'].map(filter => (
                          <button
                            key={filter}
                            className={`admin-filter-btn ${logFilter === filter ? 'active' : ''}`}
                            onClick={() => setLogFilter(filter)}
                            style={{ fontSize: '0.875rem', padding: '0.5rem 1rem' }}
                          >
                            {filter.replace('_', ' ').split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                          </button>
                        ))}
                    </div>
                    </div>
                    <div className="admin-table-container">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Type</th>
                            <th>User</th>
                            <th>Action</th>
                            <th>Timestamp</th>
                            <th>IP Address</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activityLogs
                            .filter(log => logFilter === 'all' || log.type === logFilter)
                            .map(log => (
                            <tr key={log.id}>
                              <td><span className={`user-type-badge ${log.type}`}>{log.type.replace('_', ' ')}</span></td>
                              <td>{log.user}</td>
                              <td>{log.action}</td>
                              <td>{log.timestamp}</td>
                              <td>{log.ip}</td>
                              <td>
                                <span className={`status-badge ${log.status}`}>{log.status}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    </div>
                  
                  {/* System Reports */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                      <h3 style={{ margin: 0 }}>System Reports</h3>
                      <button 
                        className="action-btn add-btn"
                        onClick={() => {
                          const reportType = prompt('Report type (daily/weekly/monthly):', 'daily')
                          if (reportType) {
                            const newReport = {
                              id: Date.now(),
                              type: reportType,
                              title: `${reportType.charAt(0).toUpperCase() + reportType.slice(1)} Report`,
                              date: new Date().toISOString().split('T')[0],
                              data: {
                                newUsers: Math.floor(Math.random() * 50),
                                posts: Math.floor(Math.random() * 200),
                                messages: Math.floor(Math.random() * 1000),
                                reports: Math.floor(Math.random() * 20)
                              }
                            }
                            setSystemReports(prev => [newReport, ...prev])
                            alert('Report generated!')
                          }
                        }}
                      >
                        Generate New Report
                      </button>
                  </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
                      {systemReports.map(report => (
                        <div 
                          key={report.id} 
                          style={{ 
                            background: 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
                            borderRadius: '16px',
                            padding: '1.75rem',
                            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(0, 0, 0, 0.04)',
                            border: '1px solid rgba(0, 53, 122, 0.08)',
                            transition: 'all 0.3s ease',
                            position: 'relative',
                            overflow: 'hidden'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.transform = 'translateY(-4px)'
                            e.currentTarget.style.boxShadow = '0 8px 24px rgba(0, 0, 0, 0.12), 0 0 0 1px rgba(0, 53, 122, 0.12)'
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.transform = 'translateY(0)'
                            e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(0, 53, 122, 0.04)'
                          }}
                        >
                          {/* Header with gradient accent */}
                          <div style={{ 
                            display: 'flex', 
                            justifyContent: 'space-between', 
                            alignItems: 'flex-start', 
                            marginBottom: '1.25rem',
                            paddingBottom: '1rem',
                            borderBottom: '2px solid rgba(0, 53, 122, 0.1)'
                          }}>
                            <div>
                              <h4 style={{ 
                                margin: 0, 
                                fontSize: '1.25rem',
                                fontWeight: '700',
                                color: '#00357A',
                                marginBottom: '0.25rem'
                              }}>
                                {report.title}
                              </h4>
                              <p style={{ 
                                color: '#666', 
                                fontSize: '0.875rem',
                                margin: 0,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem'
                              }}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{ opacity: 0.6 }}>
                                  <path d="M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zM7 10h5v5H7z" fill="currentColor"/>
                                </svg>
                                {report.date}
                              </p>
                      </div>
                            <span style={{
                              padding: '0.375rem 0.875rem',
                              borderRadius: '20px',
                              fontSize: '0.75rem',
                              fontWeight: '600',
                              textTransform: 'uppercase',
                              letterSpacing: '0.5px',
                              background: report.type === 'daily' 
                                ? 'linear-gradient(135deg, #2196F3 0%, #1976D2 100%)'
                                : report.type === 'weekly'
                                ? 'linear-gradient(135deg, #9C27B0 0%, #7B1FA2 100%)'
                                : 'linear-gradient(135deg, #FF9800 0%, #F57C00 100%)',
                              color: 'white',
                              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)'
                            }}>
                              {report.type}
                            </span>
                    </div>
                          
                          {/* Metrics Grid */}
                          <div style={{ 
                            display: 'grid', 
                            gridTemplateColumns: 'repeat(2, 1fr)', 
                            gap: '1rem',
                            marginBottom: '1.5rem'
                          }}>
                            <div style={{
                              background: 'linear-gradient(135deg, #E3F2FD 0%, #BBDEFB 100%)',
                              borderRadius: '12px',
                              padding: '1rem',
                              textAlign: 'center',
                              border: '1px solid rgba(33, 150, 243, 0.2)'
                            }}>
                              <div style={{ 
                                display: 'flex', 
                                justifyContent: 'center', 
                                alignItems: 'center',
                                marginBottom: '0.5rem'
                              }}>
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style={{ color: '#1976D2' }}>
                                  <path d="M16 7C16 9.20914 14.2091 11 12 11C9.79086 11 8 9.20914 8 7C8 4.79086 9.79086 3 12 3C14.2091 3 16 4.79086 16 7Z" fill="currentColor"/>
                                  <path d="M12 14C8.13401 14 5 17.134 5 21H19C19 17.134 15.866 14 12 14Z" fill="currentColor"/>
                                </svg>
                      </div>
                              <div style={{ 
                                fontSize: '1.75rem', 
                                fontWeight: '700', 
                                color: '#1976D2',
                                marginBottom: '0.25rem'
                              }}>
                                {report.data.newUsers}
                              </div>
                              <div style={{ 
                                fontSize: '0.75rem', 
                                color: '#424242',
                                fontWeight: '500',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px'
                              }}>
                                New Users
                              </div>
                            </div>
                            
                            <div style={{
                              background: 'linear-gradient(135deg, #F3E5F5 0%, #E1BEE7 100%)',
                              borderRadius: '12px',
                              padding: '1rem',
                              textAlign: 'center',
                              border: '1px solid rgba(156, 39, 176, 0.2)'
                            }}>
                              <div style={{ 
                                display: 'flex', 
                                justifyContent: 'center', 
                                alignItems: 'center',
                                marginBottom: '0.5rem'
                              }}>
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style={{ color: '#7B1FA2' }}>
                                  <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" fill="currentColor"/>
                                </svg>
                              </div>
                              <div style={{ 
                                fontSize: '1.75rem', 
                                fontWeight: '700', 
                                color: '#7B1FA2',
                                marginBottom: '0.25rem'
                              }}>
                                {report.data.posts}
                              </div>
                              <div style={{ 
                                fontSize: '0.75rem', 
                                color: '#424242',
                                fontWeight: '500',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px'
                              }}>
                                Posts
                              </div>
                            </div>
                            
                            <div style={{
                              background: 'linear-gradient(135deg, #E8F5E9 0%, #C8E6C9 100%)',
                              borderRadius: '12px',
                              padding: '1rem',
                              textAlign: 'center',
                              border: '1px solid rgba(76, 175, 80, 0.2)'
                            }}>
                              <div style={{ 
                                display: 'flex', 
                                justifyContent: 'center', 
                                alignItems: 'center',
                                marginBottom: '0.5rem'
                              }}>
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style={{ color: '#388E3C' }}>
                                  <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z" fill="currentColor"/>
                                </svg>
                              </div>
                              <div style={{ 
                                fontSize: '1.75rem', 
                                fontWeight: '700', 
                                color: '#388E3C',
                                marginBottom: '0.25rem'
                              }}>
                                {report.data.messages.toLocaleString()}
                              </div>
                              <div style={{ 
                                fontSize: '0.75rem', 
                                color: '#424242',
                                fontWeight: '500',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px'
                              }}>
                                Messages
                              </div>
                            </div>
                            
                            <div style={{
                              background: 'linear-gradient(135deg, #FFF3E0 0%, #FFE0B2 100%)',
                              borderRadius: '12px',
                              padding: '1rem',
                              textAlign: 'center',
                              border: '1px solid rgba(255, 152, 0, 0.2)'
                            }}>
                              <div style={{ 
                                display: 'flex', 
                                justifyContent: 'center', 
                                alignItems: 'center',
                                marginBottom: '0.5rem'
                              }}>
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style={{ color: '#F57C00' }}>
                                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" fill="currentColor"/>
                                </svg>
                              </div>
                              <div style={{ 
                                fontSize: '1.75rem', 
                                fontWeight: '700', 
                                color: '#F57C00',
                                marginBottom: '0.25rem'
                              }}>
                                {report.data.reports}
                              </div>
                              <div style={{ 
                                fontSize: '0.75rem', 
                                color: '#424242',
                                fontWeight: '500',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px'
                              }}>
                                Reports
                              </div>
                            </div>
                          </div>
                          
                          {/* Download Button */}
                          <button 
                            className="action-btn view-btn" 
                            style={{ 
                              width: '100%',
                              padding: '0.875rem 1.5rem',
                              fontSize: '0.9375rem',
                              fontWeight: '600',
                              borderRadius: '10px',
                              background: 'linear-gradient(135deg, #00357A 0%, #002a5f 100%)',
                              border: 'none',
                              boxShadow: '0 4px 12px rgba(0, 53, 122, 0.3)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.5rem',
                              transition: 'all 0.3s ease'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.transform = 'translateY(-2px)'
                              e.currentTarget.style.boxShadow = '0 6px 16px rgba(0, 53, 122, 0.4)'
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.transform = 'translateY(0)'
                              e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 53, 122, 0.3)'
                            }}
                            onClick={() => alert(`Generating ${report.type} report...`)}
                          >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                              <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" fill="white"/>
                            </svg>
                            Download Report
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              
              {adminActiveNav === 'notifications' && (
                <div className="admin-section">
                  <h2 className="admin-section-title">System Notifications</h2>
                  
                  {/* Create New Notification */}
                  <div className="notification-admin-form" style={{ marginBottom: '2rem', padding: '1.5rem', background: 'white', borderRadius: '12px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
                    <h3 style={{ marginTop: 0 }}>Create System Notification</h3>
                    <div className="form-field" style={{ marginBottom: '1rem' }}>
                      <label htmlFor="notification-title" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Title *</label>
                      <input
                        type="text"
                        id="notification-title"
                        className="form-input"
                        placeholder="Notification title"
                        value={notificationForm.title}
                        onChange={(e) => setNotificationForm(prev => ({ ...prev, title: e.target.value }))}
                      />
                    </div>
                    <div className="form-field" style={{ marginBottom: '1rem' }}>
                      <label htmlFor="notification-message" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Message *</label>
                    <textarea
                        id="notification-message"
                      className="config-textarea"
                      placeholder="Enter notification message..."
                      rows="4"
                        value={notificationForm.message}
                        onChange={(e) => setNotificationForm(prev => ({ ...prev, message: e.target.value }))}
                      />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                      <div className="form-field">
                        <label htmlFor="notification-type" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Type</label>
                        <select
                          id="notification-type"
                          className="form-input"
                          value={notificationForm.type}
                          onChange={(e) => setNotificationForm(prev => ({ ...prev, type: e.target.value }))}
                        >
                          <option value="info">Info</option>
                          <option value="announcement">Announcement</option>
                          <option value="warning">Warning</option>
                          <option value="maintenance">Maintenance</option>
                        </select>
                      </div>
                      <div className="form-field">
                        <label htmlFor="notification-target" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Target Audience</label>
                        <select
                          id="notification-target"
                          className="form-input"
                          value={notificationForm.target}
                          onChange={(e) => setNotificationForm(prev => ({ ...prev, target: e.target.value }))}
                        >
                          <option value="all">All Users</option>
                          <option value="students">Students Only</option>
                          <option value="professors">Professors Only</option>
                          <option value="admins">Admins Only</option>
                        </select>
                      </div>
                    </div>
                    <button 
                      className="action-btn send-btn" 
                      onClick={() => {
                        if (!notificationForm.title.trim() || !notificationForm.message.trim()) {
                          alert('Please fill in all required fields')
                          return
                        }
                        const newNotification = {
                          id: Date.now(),
                          ...notificationForm,
                          sent: false,
                          date: new Date().toISOString().split('T')[0]
                        }
                        setSystemNotifications(prev => [newNotification, ...prev])
                        setNotificationForm({ title: '', message: '', type: 'info', target: 'all' })
                        alert('Notification created! You can send it from the list below.')
                      }}
                    >
                      Create Notification
                    </button>
                  </div>
                  
                  {/* Notification List */}
                  <div>
                    <h3 style={{ marginBottom: '1rem' }}>Notification History</h3>
                    <div className="reports-list">
                      {systemNotifications.length === 0 ? (
                        <div className="admin-empty-state">
                          <p>No notifications created yet</p>
                        </div>
                      ) : (
                        systemNotifications.map(notification => (
                          <div key={notification.id} className="report-card">
                            <div className="report-header">
                              <span className={`report-type ${notification.type}`}>{notification.type.toUpperCase()}</span>
                              <span className={`report-status ${notification.sent ? 'resolved' : 'pending'}`}>
                                {notification.sent ? 'SENT' : 'DRAFT'}
                              </span>
                            </div>
                            <div className="report-content">
                              <p><strong>Title:</strong> {notification.title}</p>
                              <p><strong>Message:</strong> {notification.message}</p>
                              <p><strong>Target:</strong> {notification.target === 'all' ? 'All Users' : notification.target.charAt(0).toUpperCase() + notification.target.slice(1)}</p>
                              <p><strong>Date:</strong> {notification.date}</p>
                            </div>
                            <div className="report-actions">
                              {!notification.sent && (
                                <button 
                                  className="action-btn send-btn" 
                                  onClick={() => {
                                    if (window.confirm(`Send this notification to ${notification.target === 'all' ? 'all users' : notification.target}?`)) {
                                      setSystemNotifications(prev => prev.map(n => 
                                        n.id === notification.id ? { ...n, sent: true } : n
                                      ))
                        alert('Notification sent!')
                                    }
                                  }}
                                >
                                  Send Notification
                                </button>
                              )}
                              <button 
                                className="action-btn remove-btn" 
                                onClick={() => {
                                  if (window.confirm('Delete this notification?')) {
                                    setSystemNotifications(prev => prev.filter(n => n.id !== notification.id))
                                  }
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
              
              {adminActiveNav === 'settings' && (
                <div className="settings-container">
                  <aside className="settings-sidebar">
                    <h2 className="settings-title">Admin Settings</h2>
                    <nav className="settings-nav" role="navigation" aria-label="Admin settings navigation">
                      {SETTINGS_CATEGORIES.filter(category => category.id !== 'privacy').map(category => (
                        <button
                          key={category.id}
                          className={`settings-nav-item ${adminSelectedSetting === category.id ? 'active' : ''}`}
                          onClick={() => {
                            setAdminSelectedSetting(category.id)
                            setAdminSecuritySubPage(null)
                          }}
                          aria-current={adminSelectedSetting === category.id ? 'page' : undefined}
                        >
                          <img 
                            src={`/${category.icon}.svg`} 
                            alt="" 
                            width="20" 
                            height="20"
                            aria-hidden="true"
                          />
                          <span>{category.name}</span>
                        </button>
                      ))}
                    </nav>
                  </aside>
                  <main className="settings-content">
                    {adminSelectedSetting === 'account' && (
                      <div className="settings-section">
                        <h3 className="settings-section-title">Account Information</h3>
                        <p className="settings-section-description">Update your admin account information and profile details.</p>
                        <div className="settings-profile-section">
                          <div className="settings-profile-avatar">
                            <img src={adminProfilePhoto} alt="Admin Profile" className="settings-avatar-img" />
                            <input
                              type="file"
                              ref={adminFileInputRef}
                              accept="image/*"
                              onChange={handleAdminProfilePhotoChange}
                              style={{ display: 'none' }}
                              aria-label="Upload profile picture"
                            />
                            <button 
                              className="settings-avatar-change" 
                              aria-label="Change profile picture"
                              onClick={() => adminFileInputRef.current?.click()}
                            >
                              <img
                                src="/camera.svg"
                                alt=""
                                width="20"
                                height="20"
                                style={{ filter: 'brightness(0) invert(1)' }}
                                aria-hidden="true"
                              />
                            </button>
                        </div>
                          <div className="settings-form">
                            <div className="settings-field">
                              <label htmlFor="admin-settings-name" className="settings-label">Name</label>
                              <input
                                type="text"
                                id="admin-settings-name"
                                className="settings-input"
                                value={adminAccountData.name}
                                onChange={(e) => setAdminAccountData(prev => ({ ...prev, name: e.target.value }))}
                                placeholder="Enter your first name"
                              />
                        </div>
                            <div className="settings-field">
                              <label htmlFor="admin-settings-surname" className="settings-label">Surname</label>
                              <input
                                type="text"
                                id="admin-settings-surname"
                                className="settings-input"
                                value={adminAccountData.surname}
                                onChange={(e) => setAdminAccountData(prev => ({ ...prev, surname: e.target.value }))}
                                placeholder="Enter your last name"
                              />
                        </div>
                            <div className="settings-field">
                              <label htmlFor="admin-settings-email" className="settings-label">Email</label>
                              <input
                                type="email"
                                id="admin-settings-email"
                                className="settings-input"
                                value={adminAccountData.email}
                                readOnly
                                disabled
                                placeholder="your.email@polytechnic.am"
                              />
                      </div>
                            <div className="settings-field">
                              <label htmlFor="admin-settings-phone" className="settings-label">Phone <span className="settings-optional">(Optional)</span></label>
                              <div className="settings-phone-input-group">
                                <select
                                  id="admin-settings-phone-country"
                                  className="settings-phone-country-select"
                                  value={adminAccountData.phoneCountryCode || ''}
                                  onChange={(e) => {
                                    const newCode = e.target.value
                                    const exactLength = PHONE_LENGTH_LIMITS[newCode] || 15
                                    const currentDigits = adminAccountData.phone.replace(/\D/g, '')
                                    setAdminAccountData(prev => ({ 
                                      ...prev, 
                                      phoneCountryCode: newCode,
                                      phone: currentDigits.slice(0, exactLength)
                                    }))
                                    if (currentDigits && currentDigits.length !== exactLength) {
                                      setAdminPhoneError(`Phone number must be exactly ${exactLength} digits`)
                                    } else {
                                      setAdminPhoneError('')
                                    }
                                  }}
                                >
                                  <option value="">Select Country</option>
                                  {COUNTRY_CODES.map(country => (
                                    <option key={country.code} value={country.code}>
                                      {country.flag} {country.code} ({country.name})
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="tel"
                                  id="admin-settings-phone"
                                  className={`settings-input settings-phone-input ${adminPhoneError ? 'error' : ''}`}
                                  value={adminAccountData.phone}
                                  onChange={(e) => {
                                    const digitsOnly = e.target.value.replace(/\D/g, '')
                                    const exactLength = PHONE_LENGTH_LIMITS[adminAccountData.phoneCountryCode] || 15
                                    const limitedDigits = digitsOnly.slice(0, exactLength)
                                    setAdminAccountData(prev => ({ ...prev, phone: limitedDigits }))
                                    
                                    if (limitedDigits && limitedDigits.length !== exactLength) {
                                      setAdminPhoneError(`Phone number must be exactly ${exactLength} digits`)
                                    } else {
                                      setAdminPhoneError('')
                                    }
                                  }}
                                  onBlur={(e) => {
                                    const digits = e.target.value.replace(/\D/g, '')
                                    const exactLength = PHONE_LENGTH_LIMITS[adminAccountData.phoneCountryCode] || 15
                                    if (digits && digits.length !== exactLength) {
                                      setAdminPhoneError(`Phone number must be exactly ${exactLength} digits`)
                                    } else {
                                      setAdminPhoneError('')
                                    }
                                  }}
                                  maxLength={PHONE_LENGTH_LIMITS[adminAccountData.phoneCountryCode] || 15}
                                  placeholder="XXXXXXXXX"
                                />
                  </div>
                              {adminPhoneError && <span className="settings-error-message">{adminPhoneError}</span>}
                              {!adminPhoneError && adminAccountData.phone && adminAccountData.phoneCountryCode && (
                                <span className="settings-phone-hint">
                                  {PHONE_LENGTH_LIMITS[adminAccountData.phoneCountryCode] || 15} digits required for {adminAccountData.phoneCountryCode}
                                </span>
                              )}
                    </div>
                            <div className="settings-field">
                              <label className="subjects-label" htmlFor="admin-settings-department">
                                Department:
                              </label>
                              <div className="subjects-dropdown-wrapper">
                                <div 
                                  className="subjects-selected-display"
                                  role="textbox"
                                  aria-readonly="true"
                                  id="admin-settings-department"
                                  style={{ cursor: 'default', opacity: 0.6 }}
                                >
                                  <span className="subjects-selected">
                                    {adminAccountData.department || 'Administration'}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <div className="settings-field">
                              <label htmlFor="admin-settings-info" className="settings-label">Info <span className="settings-optional">(Optional)</span></label>
                              <input
                                type="text"
                                id="admin-settings-info"
                                className="settings-input"
                                value={adminAccountData.info || ''}
                                onChange={(e) => {
                                  const value = e.target.value.slice(0, 50)
                                  setAdminAccountData(prev => ({ ...prev, info: value }))
                                }}
                                maxLength={50}
                                placeholder="Enter additional information"
                              />
                              <span className="settings-char-count">{adminAccountData.info?.length || 0}/50</span>
                            </div>
                            <div className="settings-actions">
                              <button 
                                className="settings-save-btn"
                                onClick={() => {
                                  if (adminPhoneError) {
                                    alert('Please fix the phone number error before saving')
                                    return
                                  }
                                  if (adminAccountData.email && !adminAccountData.email.endsWith('@polytechnic.am')) {
                                    alert('Email must end with @polytechnic.am')
                                    return
                                  }
                                  if (adminAccountData.phone) {
                                    const exactLength = PHONE_LENGTH_LIMITS[adminAccountData.phoneCountryCode] || 15
                                    if (adminAccountData.phone.length !== exactLength) {
                                      setAdminPhoneError(`Phone number must be exactly ${exactLength} digits`)
                                      alert(`Phone number must be exactly ${exactLength} digits`)
                                      return
                                    }
                                  }
                                  alert('Account information saved successfully!')
                                }}
                              >
                                Save Changes
                              </button>
                            </div>
                          </div>
                          </div>
                        </div>
                      )}
                      
                    {adminSelectedSetting === 'security' && !adminSecuritySubPage && (
                      <div className="settings-section">
                        <h3 className="settings-section-title">Security</h3>
                        <p className="settings-section-description">Manage your account security and data.</p>
                        <div className="settings-options-list">
                          <button 
                            className="settings-option-item"
                            onClick={() => setAdminSecuritySubPage('password')}
                          >
                            <span>Change Password</span>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                              <path d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z" fill="#666"/>
                            </svg>
                          </button>
                          <button 
                            className="settings-option-item"
                            onClick={() => {
                              if (confirm('Download all your account data? This may take a few minutes.')) {
                                const userData = {
                                  accountData: adminAccountData,
                                  preferences: adminPreferences,
                                  notificationSettings: adminNotificationSettings,
                                  securitySettings: adminSecuritySettings,
                                  exportDate: new Date().toISOString()
                                }
                                const dataStr = JSON.stringify(userData, null, 2)
                                const dataBlob = new Blob([dataStr], { type: 'application/json' })
                                const url = URL.createObjectURL(dataBlob)
                                const link = document.createElement('a')
                                link.href = url
                                link.download = `admin-data-${new Date().toISOString().split('T')[0]}.json`
                                document.body.appendChild(link)
                                link.click()
                                document.body.removeChild(link)
                                URL.revokeObjectURL(url)
                                alert('Your data has been downloaded successfully!')
                              }
                            }}
                          >
                            <span>Download My Data</span>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                              <path d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z" fill="#666"/>
                            </svg>
                          </button>
                          <button 
                            className="settings-option-item"
                            onClick={() => setAdminSecuritySubPage('sessions')}
                          >
                            <span>Active Sessions</span>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                              <path d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z" fill="#666"/>
                            </svg>
                          </button>
                          <button 
                            className="settings-option-item settings-danger-option"
                            onClick={() => {
                              if (confirm('Are you sure you want to delete your account? A verification link will be sent to your email.')) {
                                // Generate a unique token for account deletion
                                const token = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
                                setDeleteAccountToken(token)
                                setDeleteAccountEmailSent(true)
                                
                                // Store token in localStorage temporarily
                                localStorage.setItem('deleteAccountToken', token)
                                localStorage.setItem('deleteAccountEmail', adminAccountData.email)
                                
                                // Show the verification link (in development mode)
                                const verificationLink = `${window.location.origin}?deleteAccount=${token}`
                                alert(`Verification link sent to ${adminAccountData.email}!\n\nDevelopment Mode - Your verification link:\n${verificationLink}\n\nClick this link to confirm account deletion.`)
                                
                                // Navigate to verification page
                                setCurrentPage(PAGES.DELETE_ACCOUNT_VERIFY)
                              }
                            }}
                          >
                            <span>Delete Account</span>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                              <path d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z" fill="#d32f2f"/>
                            </svg>
                          </button>
                        </div>
                      </div>
                    )}
                    
                    {adminSelectedSetting === 'security' && adminSecuritySubPage === 'password' && (
                      <div className="settings-section">
                        <button 
                          className="settings-back-btn"
                          onClick={() => setAdminSecuritySubPage(null)}
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M15.41 7.41L14 6L8 12L14 18L15.41 16.59L10.83 12L15.41 7.41Z" fill="#666"/>
                          </svg>
                          Back
                        </button>
                        <h3 className="settings-section-title">Change Password</h3>
                        <p className="settings-section-description">Update your password to keep your account secure.</p>
                        <div className="settings-form settings-password-form">
                          <PasswordInput
                            value={adminSettingsCurrentPassword}
                            onChange={(e) => {
                              setAdminSettingsCurrentPassword(e.target.value)
                              setAdminSettingsPasswordError('')
                            }}
                            onBlur={() => {}}
                            error={adminSettingsPasswordError}
                            placeholder="Current Password"
                            show={showAdminCurrentPassword}
                            onToggle={() => setShowAdminCurrentPassword(!showAdminCurrentPassword)}
                            id="admin-current-password-settings"
                          />
                          <PasswordInput
                            value={adminSettingsNewPassword}
                            onChange={(e) => {
                              setAdminSettingsNewPassword(e.target.value)
                              setAdminSettingsPasswordError('')
                            }}
                            onBlur={() => {}}
                            error=""
                            placeholder="New Password"
                            show={showAdminNewPassword}
                            onToggle={() => setShowAdminNewPassword(!showAdminNewPassword)}
                            id="admin-new-password-settings"
                          />
                          <PasswordInput
                            value={adminSettingsConfirmPassword}
                            onChange={(e) => {
                              setAdminSettingsConfirmPassword(e.target.value)
                              setAdminSettingsPasswordError('')
                            }}
                            onBlur={() => {}}
                            error=""
                            placeholder="Confirm New Password"
                            show={showAdminConfirmPassword}
                            onToggle={() => setShowAdminConfirmPassword(!showAdminConfirmPassword)}
                            id="admin-confirm-password-settings"
                          />
                          <div className="settings-actions">
                            <button 
                              className="settings-save-btn"
                              onClick={() => {
                                if (!adminSettingsCurrentPassword) {
                                  setAdminSettingsPasswordError('Current password is required')
                                  return
                                }
                                if (adminSettingsNewPassword !== adminSettingsConfirmPassword) {
                                  setAdminSettingsPasswordError('New passwords do not match')
                                  return
                                }
                                if (adminSettingsNewPassword.length < PASSWORD_MIN_LENGTH) {
                                  setAdminSettingsPasswordError(`Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
                                  return
                                }
                                alert('Password changed successfully!')
                                setAdminSettingsCurrentPassword('')
                                setAdminSettingsNewPassword('')
                                setAdminSettingsConfirmPassword('')
                                setAdminSettingsPasswordError('')
                              }}
                            >
                              Change Password
                            </button>
                            <button 
                              className="settings-cancel-btn"
                              onClick={() => {
                                setAdminSecuritySubPage(null)
                                setAdminSettingsCurrentPassword('')
                                setAdminSettingsNewPassword('')
                                setAdminSettingsConfirmPassword('')
                                setAdminSettingsPasswordError('')
                              }}
                            >
                              Cancel
                            </button>
                            </div>
                          </div>
                        </div>
                      )}
                      
                    {adminSelectedSetting === 'security' && adminSecuritySubPage === 'sessions' && (
                      <div className="settings-section">
                        <button 
                          className="settings-back-btn"
                          onClick={() => setAdminSecuritySubPage(null)}
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M15.41 7.41L14 6L8 12L14 18L15.41 16.59L10.83 12L15.41 7.41Z" fill="#666"/>
                          </svg>
                          Back
                        </button>
                        <h3 className="settings-section-title">Active Sessions</h3>
                        <p className="settings-section-description">Manage devices where you're currently signed in. Sign out from any device you don't recognize.</p>
                        <div className="active-sessions-list">
                          {activeSessions.map(session => (
                            <div key={session.id} className="active-session-item">
                              <div className="session-info">
                                <div className="session-device-icon">
                                  {session.device.includes('Chrome') ? (
                                    <img src="/chrome.svg" alt="Chrome" width="24" height="24" />
                                  ) : session.device.includes('Safari') ? (
                                    <img src="/safari-icon.png" alt="Safari" width="24" height="24" />
                                  ) : (
                                    <img src="/firefox.svg" alt="Firefox" width="24" height="24" />
                                  )}
                                </div>
                                <div className="session-details">
                                  <h4 className="session-device">{session.device}</h4>
                                  <p className="session-location">{session.location}</p>
                                  <p className="session-time">Last active: {session.lastActive}</p>
                                  {session.current && (
                                    <span className="session-current-badge">Current Session</span>
                                  )}
                                </div>
                              </div>
                              {!session.current && (
                                <button 
                                  className="active-session-sign-out-btn"
                                  onClick={() => {
                                    if (confirm(`Sign out from ${session.device}?`)) {
                                      setActiveSessions(activeSessions.filter(s => s.id !== session.id))
                                      alert(`Signed out from ${session.device} successfully!`)
                                    }
                                  }}
                                  aria-label={`Sign out from ${session.device}`}
                                >
                                  Sign Out
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                        <div className="settings-actions">
                          <button 
                            className="settings-danger-btn"
                            onClick={() => {
                              if (confirm('Sign out from all other devices?')) {
                                setActiveSessions(activeSessions.filter(s => s.current))
                                alert('Signed out from all other devices successfully!')
                              }
                            }}
                          >
                            Sign Out from All Other Devices
                          </button>
                        </div>
                      </div>
                    )}
                    
                    {adminSelectedSetting === 'notifications' && (
                      <div className="settings-section">
                        <h3 className="settings-section-title">Notification Preferences</h3>
                        <p className="settings-section-description">Manage how and when you receive notifications.</p>
                        
                        <div className="notification-section-group">
                          <h4 className="notification-group-title">General Notifications</h4>
                          <div className="settings-notifications-list">
                            <div className="settings-notification-item">
                              <div className="notification-item-info">
                                <h4 className="notification-item-title">Email Notifications</h4>
                                <p className="notification-item-desc">Receive notifications via email</p>
                              </div>
                              <label className="settings-toggle">
                              <input
                                  type="checkbox"
                                  checked={adminNotificationSettings.emailNotifications}
                                  onChange={(e) => setAdminNotificationSettings(prev => ({ ...prev, emailNotifications: e.target.checked }))}
                                />
                                <span className="toggle-slider"></span>
                              </label>
                            </div>
                            <div className="settings-notification-item">
                              <div className="notification-item-info">
                                <h4 className="notification-item-title">Push Notifications</h4>
                                <p className="notification-item-desc">Receive browser push notifications</p>
                              </div>
                              <label className="settings-toggle">
                              <input
                                  type="checkbox"
                                  checked={adminNotificationSettings.pushNotifications}
                                  onChange={(e) => setAdminNotificationSettings(prev => ({ ...prev, pushNotifications: e.target.checked }))}
                                />
                                <span className="toggle-slider"></span>
                              </label>
                            </div>
                            <div className="settings-notification-item">
                              <div className="notification-item-info">
                                <h4 className="notification-item-title">Quiet Hours</h4>
                                <p className="notification-item-desc">Mute notifications during specified hours</p>
                              </div>
                              <label className="settings-toggle">
                              <input
                                  type="checkbox"
                                  checked={adminNotificationSettings.quietHours}
                                  onChange={(e) => setAdminNotificationSettings(prev => ({ ...prev, quietHours: e.target.checked }))}
                                />
                                <span className="toggle-slider"></span>
                              </label>
                            </div>
                            {adminNotificationSettings.quietHours && (
                              <div className="settings-quiet-hours">
                                <div className="settings-field">
                                  <label className="settings-label">From</label>
                                  <input
                                    type="time"
                                    className="settings-input"
                                    value={adminNotificationSettings.quietHoursStart}
                                    onChange={(e) => setAdminNotificationSettings(prev => ({ ...prev, quietHoursStart: e.target.value }))}
                                  />
                                </div>
                                <div className="settings-field">
                                  <label className="settings-label">To</label>
                                  <input
                                    type="time"
                                    className="settings-input"
                                    value={adminNotificationSettings.quietHoursEnd}
                                    onChange={(e) => setAdminNotificationSettings(prev => ({ ...prev, quietHoursEnd: e.target.value }))}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="notification-section-group">
                          <h4 className="notification-group-title">Admin-Specific Notifications</h4>
                          <div className="settings-notifications-list">
                            <div className="settings-notification-item">
                              <div className="notification-item-info">
                                <h4 className="notification-item-title">User Reports</h4>
                                <p className="notification-item-desc">When content is reported by users</p>
                              </div>
                              <label className="settings-toggle">
                                <input
                                  type="checkbox"
                                  checked={adminNotificationSettings.userReports}
                                  onChange={(e) => setAdminNotificationSettings(prev => ({ ...prev, userReports: e.target.checked }))}
                                />
                                <span className="toggle-slider"></span>
                              </label>
                            </div>
                            <div className="settings-notification-item">
                              <div className="notification-item-info">
                                <h4 className="notification-item-title">System Alerts</h4>
                                <p className="notification-item-desc">Critical system alerts and warnings</p>
                              </div>
                              <label className="settings-toggle">
                              <input
                                  type="checkbox"
                                  checked={adminNotificationSettings.systemAlerts}
                                  onChange={(e) => setAdminNotificationSettings(prev => ({ ...prev, systemAlerts: e.target.checked }))}
                                />
                                <span className="toggle-slider"></span>
                              </label>
                            </div>
                            <div className="settings-notification-item">
                              <div className="notification-item-info">
                                <h4 className="notification-item-title">Security Alerts</h4>
                                <p className="notification-item-desc">Security-related events and breaches</p>
                              </div>
                              <label className="settings-toggle">
                                <input
                                  type="checkbox"
                                  checked={adminNotificationSettings.securityAlerts}
                                  onChange={(e) => setAdminNotificationSettings(prev => ({ ...prev, securityAlerts: e.target.checked }))}
                                />
                                <span className="toggle-slider"></span>
                              </label>
                            </div>
                            <div className="settings-notification-item">
                              <div className="notification-item-info">
                                <h4 className="notification-item-title">User Registrations</h4>
                                <p className="notification-item-desc">When new users register</p>
                              </div>
                              <label className="settings-toggle">
                                <input
                                  type="checkbox"
                                  checked={adminNotificationSettings.userRegistrations}
                                  onChange={(e) => setAdminNotificationSettings(prev => ({ ...prev, userRegistrations: e.target.checked }))}
                                />
                                <span className="toggle-slider"></span>
                              </label>
                              </div>
                            <div className="settings-notification-item">
                              <div className="notification-item-info">
                                <h4 className="notification-item-title">Content Moderation</h4>
                                <p className="notification-item-desc">Updates on content moderation actions</p>
                              </div>
                              <label className="settings-toggle">
                                <input
                                  type="checkbox"
                                  checked={adminNotificationSettings.contentModeration}
                                  onChange={(e) => setAdminNotificationSettings(prev => ({ ...prev, contentModeration: e.target.checked }))}
                                />
                                <span className="toggle-slider"></span>
                              </label>
                            </div>
                            <div className="settings-notification-item">
                              <div className="notification-item-info">
                                <h4 className="notification-item-title">System Maintenance</h4>
                                <p className="notification-item-desc">Maintenance schedules and updates</p>
                              </div>
                              <label className="settings-toggle">
                                <input
                                  type="checkbox"
                                  checked={adminNotificationSettings.systemMaintenance}
                                  onChange={(e) => setAdminNotificationSettings(prev => ({ ...prev, systemMaintenance: e.target.checked }))}
                                />
                                <span className="toggle-slider"></span>
                              </label>
                            </div>
                          </div>
                        </div>

                        <div className="settings-actions">
                          <button 
                            className="settings-save-btn"
                            onClick={() => alert('Notification preferences saved!')}
                          >
                            Save Preferences
                          </button>
                          </div>
                        </div>
                      )}
                      
                    {adminSelectedSetting === 'preferences' && (
                      <div className="settings-section">
                        <h3 className="settings-section-title">Preferences</h3>
                        <p className="settings-section-description">Customize your experience on NPUAverse.am</p>
                        
                        <div className="notification-section-group">
                          <h4 className="notification-group-title">Language & Region</h4>
                          <div className="settings-notifications-list">
                            <div className="settings-notification-item">
                              <div className="notification-item-info">
                                <h4 className="notification-item-title">Language</h4>
                                <p className="notification-item-desc">Choose your preferred language</p>
                              </div>
                              <select
                                className="settings-select"
                                value={adminPreferences.language}
                                onChange={(e) => setAdminPreferences(prev => ({ ...prev, language: e.target.value }))}
                              >
                                <option value="en">English</option>
                                <option value="hy">Հայերեն (Armenian)</option>
                                <option value="ru">Русский (Russian)</option>
                              </select>
                            </div>
                            </div>
                            </div>

                        <div className="notification-section-group">
                          <h4 className="notification-group-title">Appearance</h4>
                          <div className="settings-notifications-list">
                            <div className="settings-notification-item">
                              <div className="notification-item-info">
                                <h4 className="notification-item-title">Theme</h4>
                                <p className="notification-item-desc">Choose your preferred theme</p>
                              </div>
                              <select
                                className="settings-select"
                                value={adminPreferences.theme}
                                onChange={(e) => setAdminPreferences(prev => ({ ...prev, theme: e.target.value }))}
                                disabled
                                style={{ cursor: 'not-allowed', opacity: 0.5 }}
                              >
                                <option value="light">Light</option>
                                <option value="dark">Dark</option>
                                <option value="auto">Auto (System)</option>
                              </select>
                            </div>
                          </div>
                        </div>

                        <div className="settings-actions">
                          <button 
                            className="settings-save-btn"
                            onClick={() => alert('Preferences saved!')}
                          >
                            Save Preferences
                          </button>
                          </div>
                        </div>
                      )}
                    
                    {adminSelectedSetting === 'help' && (
                      <div className="settings-section">
                        <h3 className="settings-section-title">Help & Support</h3>
                        <p className="settings-section-description">Find answers to common questions and get support.</p>
                        <div className="help-content">
                          <div className="help-section">
                            <h4 className="help-section-title">Frequently Asked Questions</h4>
                            <div className="help-faq-list">
                              <div className="help-faq-item">
                                <h5 className="help-faq-question">How do I manage users?</h5>
                                <p className="help-faq-answer">
                                  Go to the Users section in the admin panel to view, suspend, verify, or archive user accounts.
                                </p>
                    </div>
                              <div className="help-faq-item">
                                <h5 className="help-faq-question">How do I moderate reported content?</h5>
                                <p className="help-faq-answer">
                                  Go to the Reported Content section to review and take action on content that has been reported by users.
                                </p>
                              </div>
                              <div className="help-faq-item">
                                <h5 className="help-faq-question">How do I create system notifications?</h5>
                                <p className="help-faq-answer">
                                  Go to the System Notifications section to create and send notifications to all users or specific groups.
                                </p>
                              </div>
                            </div>
                          </div>
                          <div className="help-section">
                            <h4 className="help-section-title">Contact Support</h4>
                            <div className="help-contact-options">
                              <a href="mailto:info@polytechnic.am" className="help-contact-item">
                                <img src="/envelope.svg" alt="Email" width="24" height="24" />
                                <div>
                                  <strong>Email Support</strong>
                                  <p>info@polytechnic.am</p>
                                </div>
                              </a>
                              <a href="tel:010580102" className="help-contact-item">
                                <img src="/phone-call.svg" alt="Phone" width="24" height="24" />
                                <div>
                                  <strong>Phone Support</strong>
                                  <p>010580102</p>
                                </div>
                              </a>
                            </div>
                          </div>
                  </div>
                </div>
              )}
              
                    {adminSelectedSetting === 'about' && (
                      <div className="settings-section">
                        <h3 className="settings-section-title">About NPUAverse.am</h3>
                        <div className="about-content">
                          <div className="about-logo-section">
                            <img src="/Polytech_Logo.png" alt="NPUA Logo" className="about-logo" />
                            <h4 className="about-platform-name">NPUAverse.am</h4>
                  </div>
                          <div className="about-info">
                            <p className="about-text">
                              NPUAverse.am is the official social networking platform for the National Polytechnic University of Armenia (NPUA). 
                              Connect with students, professors, and staff in a secure and engaging environment.
                            </p>
                            <div className="about-details">
                              <div className="about-detail-item">
                                <strong>Version:</strong> 1.0.0
                    </div>
                              <div className="about-detail-item">
                                <strong>Platform:</strong> Web Application
                    </div>
                              <div className="about-detail-item">
                                <strong>Institution:</strong> National Polytechnic University of Armenia
                    </div>
                              <div className="about-detail-item">
                                <strong>Location:</strong> Yerevan, Armenia
                    </div>
                  </div>
                            <div className="about-features">
                              <h5 className="about-subtitle">Admin Features</h5>
                              <ul className="about-features-list">
                                <li>User account management</li>
                                <li>Content moderation</li>
                                <li>System notifications</li>
                                <li>Activity reports and logs</li>
                                <li>Platform configuration</li>
                                <li>Security management</li>
                              </ul>
                            </div>
                          </div>
                  </div>
                </div>
              )}
                  </main>
                </div>
              )}
              
            </main>
          </div>
          
          {/* Graduation Modal */}
          {showGraduationModal && selectedUser && (
            <div className="modal-overlay" onClick={() => {
              setShowGraduationModal(false)
              setSelectedUser(null)
              setGraduationDate('')
            }}>
              <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                  <h3>Set Graduation Date</h3>
                  <button className="modal-close" onClick={() => {
                    setShowGraduationModal(false)
                    setSelectedUser(null)
                    setGraduationDate('')
                  }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <path d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z" fill="currentColor"/>
                    </svg>
                  </button>
                </div>
                <div className="modal-body">
                  <p>Set graduation date for <strong>{selectedUser.name} {selectedUser.surname}</strong></p>
                  <div className="form-field">
                    <label htmlFor="graduation-date">Graduation Date</label>
                    <input
                      type="date"
                      id="graduation-date"
                      value={graduationDate}
                      onChange={(e) => setGraduationDate(e.target.value)}
                      className="form-input"
                    />
                  </div>
                  <p className="form-note">This will archive the student account after graduation.</p>
                </div>
                <div className="modal-actions">
                  <button className="action-btn cancel-btn" onClick={() => {
                    setShowGraduationModal(false)
                    setSelectedUser(null)
                    setGraduationDate('')
                  }}>Cancel</button>
                  <button className="action-btn save-btn" onClick={handleSetGraduationDate} disabled={!graduationDate}>
                    Set Graduation Date
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Report Details Modal */}
          {selectedReport && (
            <div className="modal-overlay" onClick={() => setSelectedReport(null)}>
              <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                  <h3>Report Details</h3>
                  <button className="modal-close" onClick={() => setSelectedReport(null)}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <path d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z" fill="currentColor"/>
                    </svg>
                  </button>
                </div>
                <div className="modal-body">
                  <div className="report-details">
                    <div className="detail-row">
                      <strong>Type:</strong> <span>{selectedReport.type}</span>
                    </div>
                    <div className="detail-row">
                      <strong>Content ID:</strong> <span>#{selectedReport.contentId}</span>
                    </div>
                    <div className="detail-row">
                      <strong>Reported by:</strong> <span>{selectedReport.reportedBy}</span>
                    </div>
                    <div className="detail-row">
                      <strong>Reason:</strong> <span>{selectedReport.reason}</span>
                    </div>
                    <div className="detail-row">
                      <strong>Date:</strong> <span>{selectedReport.date}</span>
                    </div>
                    <div className="detail-row">
                      <strong>Status:</strong> <span className={`report-status ${selectedReport.status}`}>{selectedReport.status}</span>
                    </div>
                    {selectedReport.content && (
                      <div className="detail-row">
                        <strong>Content:</strong>
                        <div className="content-preview">{selectedReport.content}</div>
                      </div>
                    )}
                  </div>
                </div>
                <div className="modal-actions">
                  {selectedReport.status === 'pending' && (
                    <>
                      <button className="action-btn remove-btn" onClick={() => {
                        handleRemoveContent(selectedReport.id)
                        setSelectedReport(null)
                      }}>Remove Content</button>
                      <button className="action-btn approve-btn" onClick={() => {
                        handleApproveContent(selectedReport.id)
                        setSelectedReport(null)
                      }}>Approve</button>
                      <button className="action-btn resolve-btn" onClick={() => {
                        handleResolveReport(selectedReport.id)
                        setSelectedReport(null)
                      }}>Resolve</button>
                    </>
                  )}
                  <button className="action-btn cancel-btn" onClick={() => setSelectedReport(null)}>Close</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )
    }
    
    // Regular Dashboard (Student/Professor)
    return (
      <div className="dashboard-app">
        <header className="dashboard-header">
          <div className="dashboard-header-content">
            <div className="dashboard-logo-container">
              <button 
                className="logo-button" 
                onClick={() => setActiveNav('home')}
                aria-label="Go to home"
              >
              <img src="/Polytech_Logo.png" alt="NPUA Logo" className="logo-image" />
              </button>
            </div>
            <div className="search-container">
              <div className="search-input-wrapper">
                <img src="/search.svg" alt="Search" className="search-icon" />
                <input 
                  type="text" 
                  placeholder="Search" 
                  className="search-input"
                  aria-label="Search"
                />
              </div>
            </div>
            <nav className="nav-icons" aria-label="Main navigation">
              {NAV_ITEMS.map(nav => (
                <button 
                  key={nav} 
                  className={`nav-icon ${activeNav === nav ? 'active' : ''}`} 
                  onClick={() => setActiveNav(nav)} 
                  aria-label={nav}
                  aria-current={activeNav === nav ? 'page' : undefined}
                >
                  <img 
                    src={`/${getNavIconPath(nav)}.svg`} 
                    alt={nav} 
                    width="28" 
                    height="28" 
                  />
                  {nav === 'notifications' && (
                    <span className="notification-badge" aria-label="3 unread notifications">
                      3
                    </span>
                  )}
                </button>
              ))}
              <button 
                className={`nav-icon ${activeNav === 'profile' ? 'active' : ''}`} 
                onClick={() => setActiveNav('profile')} 
                aria-label="My Profile" 
                title="My Profile"
                aria-current={activeNav === 'profile' ? 'page' : undefined}
              >
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M12 12C14.21 12 16 10.21 16 8C16 5.79 14.21 4 12 4C9.79 4 8 5.79 8 8C8 10.21 9.79 12 12 12ZM12 14C9.33 14 4 15.34 4 18V20H20V18C20 15.34 14.67 14 12 14Z" fill="white"/>
                </svg>
              </button>
              <button 
                className="nav-icon theme-toggle-btn" 
                disabled
                style={{ cursor: 'default', opacity: 0.5 }}
                aria-label="Theme toggle (disabled)"
                title="Theme toggle (disabled)"
              >
                  <img src="/brightness.svg" alt="Light mode" width="28" height="28" aria-hidden="true" />
              </button>
              <button 
                className="nav-icon logout-btn" 
                onClick={() => { 
                  setCurrentPage(PAGES.SIGNIN)
                  setEmail('')
                  setPassword('')
                }} 
                aria-label="Logout" 
                title="Logout"
              >
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M17 7L15.59 8.41L18.17 11H8V13H18.17L15.59 15.59L17 17L22 12L17 7ZM4 5H12V3H4C2.9 3 2 3.9 2 5V19C2 20.1 2.9 21 4 21H12V19H4V5Z" fill="white"/>
                </svg>
              </button>
            </nav>
          </div>
        </header>
        {activeNav === 'notifications' ? (
          <div className="notifications-container">
            <main className="notifications-main">
              <div className="notifications-filters" role="tablist">
                {NOTIFICATION_FILTERS.map(filter => (
                  <button
                    key={filter}
                    className={`notification-filter-btn ${notificationFilter === filter ? 'active' : ''}`}
                    onClick={() => setNotificationFilter(filter)}
                    role="tab"
                    aria-selected={notificationFilter === filter}
                  >
                    {filter}
                  </button>
                ))}
              </div>
              <div className="notifications-list" role="list">
                {(() => {
                  // Generate notifications based on user type
                  let displayNotifications = []
                  
                  if (userType === 'professor') {
                    // Professors see join request notifications
                    const pendingRequests = joinRequests.filter(r => r.status === 'pending')
                    displayNotifications = pendingRequests.map((request, index) => {
                      // Format time from date
                      let timeText = 'Just now'
                      if (request.date) {
                        const requestDate = new Date(request.date)
                        const now = new Date()
                        const diffMs = now - requestDate
                        const diffMins = Math.floor(diffMs / 60000)
                        const diffHours = Math.floor(diffMs / 3600000)
                        const diffDays = Math.floor(diffMs / 86400000)
                        
                        if (diffMins < 1) timeText = 'Just now'
                        else if (diffMins < 60) timeText = `${diffMins}m`
                        else if (diffHours < 24) timeText = `${diffHours}hr`
                        else if (diffDays < 7) timeText = `${diffDays}day${diffDays > 1 ? 's' : ''}`
                        else timeText = `${Math.floor(diffDays / 7)}week${Math.floor(diffDays / 7) > 1 ? 's' : ''}`
                      }
                      
                      const notificationId = `join-request-${request.id || index}`
                      const isViewed = viewedNotifications.has(notificationId)
                      
                      return {
                        id: notificationId,
                        type: 'join-request',
                        icon: 'hourglass',
                        text: `New join request from ${request.studentName || request.studentEmail || 'a student'} for ${request.group} - ${request.subject}`,
                        time: timeText,
                        dotColor: isViewed ? null : 'blue',
                        background: isViewed ? 'white' : 'gradient-yellow-orange',
                        requestId: request.id,
                        request: request
                      }
                    })
                    
                    // Add friend notifications for professors too
                    const friendNotifications = NOTIFICATIONS.filter(n => n.type === 'friend')
                    displayNotifications = [...displayNotifications, ...friendNotifications]
                  } else {
                    // Students see subject/resource notifications
                    displayNotifications = NOTIFICATIONS
                  }
                  
                  // Apply filter
                  return displayNotifications
                  .filter(notif => {
                    if (notificationFilter === 'All') return true
                      if (notificationFilter === 'Resources') {
                        if (userType === 'professor') {
                          return notif.type === 'join-request'
                        }
                        return notif.type === 'subject'
                      }
                    if (notificationFilter === 'Friends') return notif.type === 'friend'
                    return true
                  })
                  .map(notification => (
                    <div
                      key={notification.id}
                      className={`notification-item ${notification.background}`}
                      role="listitem"
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                          // Mark notification as viewed if it's a join request
                          if (notification.type === 'join-request' && !viewedNotifications.has(notification.id)) {
                            const newViewed = new Set([...viewedNotifications, notification.id])
                            setViewedNotifications(newViewed)
                            localStorage.setItem('viewedNotifications', JSON.stringify([...newViewed]))
                          }
                          
                        // Navigate based on notification type
                        if (notification.type === 'subject') {
                          // Navigate to library (study resources)
                          setActiveNav('library')
                          } else if (notification.type === 'join-request') {
                            // Navigate to library to manage join requests
                            setActiveNav('library')
                            setShowManageViewersDialog(true)
                        } else if (notification.type === 'friend') {
                          // Navigate to home (posts feed)
                          setActiveNav('home')
                        } else {
                          // Default to home
                          setActiveNav('home')
                        }
                      }}
                    >
                      <div className="notification-icon">
                          {notification.type === 'join-request' ? (
                            <img 
                              src="/hourglass.png" 
                              alt="Join request" 
                              width="24" 
                              height="24" 
                            />
                          ) : (
                        <img 
                          src={`/${notification.icon}.svg`} 
                          alt={notification.type} 
                          width="24" 
                          height="24" 
                        />
                          )}
                      </div>
                      <div className="notification-content">
                        <p className="notification-text">{notification.text}</p>
                      </div>
                      <div className="notification-meta">
                        {notification.dotColor && (
                          <span className={`notification-dot ${notification.dotColor}`} aria-label="New"></span>
                        )}
                        <span className="notification-time">{notification.time}</span>
                      </div>
                    </div>
                    ))
                })()}
              </div>
            </main>
          </div>
        ) : activeNav === 'settings' ? (
          <div className="settings-container">
            <aside className="settings-sidebar">
              <h2 className="settings-title">Settings</h2>
              <nav className="settings-nav" role="navigation" aria-label="Settings navigation">
                {SETTINGS_CATEGORIES.map(category => (
                  <button
                    key={category.id}
                    className={`settings-nav-item ${selectedSetting === category.id ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedSetting(category.id)
                      setSecuritySubPage(null)
                    }}
                    aria-current={selectedSetting === category.id ? 'page' : undefined}
                  >
                    <img 
                      src={`/${category.icon}.svg`} 
                      alt="" 
                      width="20" 
                      height="20"
                      aria-hidden="true"
                    />
                    <span>{category.name}</span>
                  </button>
                ))}
              </nav>
            </aside>
            <main className="settings-content">
              {selectedSetting === 'account' && (
                <div className="settings-section">
                  <h3 className="settings-section-title">Account Information</h3>
                  <p className="settings-section-description">Update your personal information and profile details.</p>
                  <div className="settings-profile-section">
                    <div className="settings-profile-avatar">
                      <img src={profilePhoto} alt="Profile" className="settings-avatar-img" />
                      <input
                        type="file"
                        ref={fileInputRef}
                        accept="image/*"
                        onChange={handleProfilePhotoChange}
                        style={{ display: 'none' }}
                        aria-label="Upload profile picture"
                      />
                      <button 
                        className="settings-avatar-change" 
                        aria-label="Change profile picture"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <img
                          src="/camera.svg"
                          alt=""
                          width="20"
                          height="20"
                          style={{ filter: 'brightness(0) invert(1)' }}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                    <div className="settings-form">
                      <div className="settings-field">
                        <label htmlFor="settings-name" className="settings-label">Name</label>
                        <input
                          type="text"
                          id="settings-name"
                          className="settings-input"
                          value={accountData.name}
                          onChange={(e) => setAccountData(prev => ({ ...prev, name: e.target.value }))}
                          placeholder="Enter your first name"
                        />
                      </div>
                      <div className="settings-field">
                        <label htmlFor="settings-surname" className="settings-label">Surname</label>
                        <input
                          type="text"
                          id="settings-surname"
                          className="settings-input"
                          value={accountData.surname}
                          onChange={(e) => setAccountData(prev => ({ ...prev, surname: e.target.value }))}
                          placeholder="Enter your last name"
                        />
                      </div>
                      <div className="settings-field">
                        <label htmlFor="settings-email" className="settings-label">Email</label>
                        <input
                          type="email"
                          id="settings-email"
                          className="settings-input"
                          value={accountData.email}
                          readOnly
                          disabled
                          placeholder="your.email@polytechnic.am"
                        />
                      </div>
                      <div className="settings-field">
                        <label htmlFor="settings-phone" className="settings-label">Phone <span className="settings-optional">(Optional)</span></label>
                        <div className="settings-phone-input-group">
                          <select
                            id="settings-phone-country"
                            className="settings-phone-country-select"
                            value={accountData.phoneCountryCode || ''}
                            onChange={(e) => {
                              const newCode = e.target.value
                              const exactLength = PHONE_LENGTH_LIMITS[newCode] || 15
                              const currentDigits = accountData.phone.replace(/\D/g, '')
                              setAccountData(prev => ({ 
                                ...prev, 
                                phoneCountryCode: newCode,
                                phone: currentDigits.slice(0, exactLength)
                              }))
                              // Validate new length
                              if (currentDigits && currentDigits.length !== exactLength) {
                                setPhoneError(`Phone number must be exactly ${exactLength} digits`)
                              } else {
                                setPhoneError('')
                              }
                            }}
                          >
                            <option value="">Select Country</option>
                            {COUNTRY_CODES.map(country => (
                              <option key={country.code} value={country.code}>
                                {country.flag} {country.code} ({country.name})
                              </option>
                            ))}
                          </select>
                          <input
                            type="tel"
                            id="settings-phone"
                            className={`settings-input settings-phone-input ${phoneError ? 'error' : ''}`}
                            value={accountData.phone}
                            onChange={(e) => {
                              // Only allow digits
                              const digitsOnly = e.target.value.replace(/\D/g, '')
                              const exactLength = PHONE_LENGTH_LIMITS[accountData.phoneCountryCode] || 15
                              // Limit to exact length for selected country
                              const limitedDigits = digitsOnly.slice(0, exactLength)
                              setAccountData(prev => ({ ...prev, phone: limitedDigits }))
                              
                              // Validate exact length
                              if (limitedDigits && limitedDigits.length !== exactLength) {
                                setPhoneError(`Phone number must be exactly ${exactLength} digits`)
                              } else {
                                setPhoneError('')
                              }
                            }}
                            onBlur={(e) => {
                              const digits = e.target.value.replace(/\D/g, '')
                              const exactLength = PHONE_LENGTH_LIMITS[accountData.phoneCountryCode] || 15
                              if (digits && digits.length !== exactLength) {
                                setPhoneError(`Phone number must be exactly ${exactLength} digits`)
                              } else {
                                setPhoneError('')
                              }
                            }}
                            maxLength={PHONE_LENGTH_LIMITS[accountData.phoneCountryCode] || 15}
                            placeholder="XXXXXXXXX"
                          />
                        </div>
                        {phoneError && <span className="settings-error-message">{phoneError}</span>}
                        {!phoneError && accountData.phone && (
                          <span className="settings-phone-hint">
                            {PHONE_LENGTH_LIMITS[accountData.phoneCountryCode] || 15} digits required for {accountData.phoneCountryCode}
                          </span>
                        )}
                      </div>
                      <div className="settings-field">
                        <label className="subjects-label" htmlFor="settings-group-number-select">
                          {userType === 'professor' ? 'Department:' : 'Group Number:'}
                        </label>
                        <div className="subjects-dropdown-wrapper" ref={settingsGroupNumberDropdownRef}>
                          <div 
                            className="subjects-selected-display"
                            role="textbox"
                            aria-readonly="true"
                            id="settings-group-number-select"
                            style={{ cursor: 'default', opacity: 0.6 }}
                          >
                            <span className={userType === 'professor' ? 'subjects-selected' : (accountData.groupId ? 'subjects-selected' : 'subjects-placeholder')}>
                              {userType === 'professor' 
                                ? 'Computer Science'
                                : (accountData.groupId || 'No group selected')
                              }
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="settings-field">
                        <label htmlFor="settings-info" className="settings-label">Info <span className="settings-optional">(Optional)</span></label>
                        <input
                          type="text"
                          id="settings-info"
                          className="settings-input"
                          value={accountData.info || ''}
                          onChange={(e) => {
                            const value = e.target.value.slice(0, 50)
                            setAccountData(prev => ({ ...prev, info: value }))
                          }}
                          maxLength={50}
                          placeholder="Enter additional information (e.g., Bachelor: Computer Science)"
                        />
                        <span className="settings-char-count">{accountData.info?.length || 0}/50</span>
                      </div>
                      <div className="settings-actions">
                        <button 
                          className="settings-save-btn"
                          onClick={() => {
                            if (emailError) {
                              alert('Please fix the email error before saving')
                              return
                            }
                            if (accountData.email && !accountData.email.endsWith('@polytechnic.am')) {
                              setEmailError('Email must end with @polytechnic.am')
                              alert('Email must end with @polytechnic.am')
                              return
                            }
                            // Validate phone if provided
                            if (accountData.phone) {
                              const exactLength = PHONE_LENGTH_LIMITS[accountData.phoneCountryCode] || 15
                              if (accountData.phone.length !== exactLength) {
                                setPhoneError(`Phone number must be exactly ${exactLength} digits`)
                                alert(`Phone number must be exactly ${exactLength} digits`)
                                return
                              }
                            }
                            alert('Account information saved successfully!')
                          }}
                        >
                          Save Changes
                        </button>
                        <button 
                          className="settings-cancel-btn"
                          onClick={() => {
                            setAccountData({ name: 'Jack', surname: 'Griffin', email: 'jackgriffin@polytechnic.am', phoneCountryCode: '+374', phone: '77998844', groupId: 'IT 755', info: 'Bachelor: Computer Science' })
                            setEmailError('')
                            setPhoneError('')
                            setProfilePhoto('/student.png')
                            if (fileInputRef.current) {
                              fileInputRef.current.value = ''
                            }
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {selectedSetting === 'notifications' && (
                <div className="settings-section">
                  <h3 className="settings-section-title">Notification Preferences</h3>
                  <p className="settings-section-description">Manage how and when you receive notifications.</p>
                  
                  {/* General Settings */}
                  <div className="notification-section-group">
                    <h4 className="notification-group-title">Settings</h4>
                    <div className="settings-notifications-list">
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Email Notifications</h4>
                          <p className="notification-item-desc">Receive notifications via email</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.emailNotifications}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, emailNotifications: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Push Notifications</h4>
                          <p className="notification-item-desc">Receive browser push notifications</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.pushNotifications}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, pushNotifications: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Quiet Hours</h4>
                          <p className="notification-item-desc">Mute notifications during specified hours</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.quietHours}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, quietHours: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      {notificationSettings.quietHours && (
                        <div className="settings-quiet-hours">
                          <div className="settings-field">
                            <label className="settings-label">From</label>
                            <input
                              type="time"
                              className="settings-input"
                              value={notificationSettings.quietHoursStart}
                              onChange={(e) => setNotificationSettings(prev => ({ ...prev, quietHoursStart: e.target.value }))}
                            />
                          </div>
                          <div className="settings-field">
                            <label className="settings-label">To</label>
                            <input
                              type="time"
                              className="settings-input"
                              value={notificationSettings.quietHoursEnd}
                              onChange={(e) => setNotificationSettings(prev => ({ ...prev, quietHoursEnd: e.target.value }))}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Connecting with others */}
                  <div className="notification-section-group">
                    <h4 className="notification-group-title">Connecting with others</h4>
                    <div className="settings-notifications-list">
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Follower requests</h4>
                          <p className="notification-item-desc">When someone wants to follow you</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.followerRequests}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, followerRequests: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Request accepted</h4>
                          <p className="notification-item-desc">When someone accepts your follower request</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.requestAccepted}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, requestAccepted: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Mentions and tags</h4>
                          <p className="notification-item-desc">When someone mentions or tags you</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.mentionsOrTags}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, mentionsOrTags: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Posting and commenting */}
                  <div className="notification-section-group">
                    <h4 className="notification-group-title">Posting and commenting</h4>
                    <div className="settings-notifications-list">
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Comments on my posts</h4>
                          <p className="notification-item-desc">When someone comments on your posts</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.commentsOnPost}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, commentsOnPost: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Replies to my comments</h4>
                          <p className="notification-item-desc">When someone replies to your comments</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.repliesToComment}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, repliesToComment: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Tagged in posts or comments</h4>
                          <p className="notification-item-desc">When you're tagged in a post or comment</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.taggedInPostOrComment}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, taggedInPostOrComment: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Reactions to my posts</h4>
                          <p className="notification-item-desc">When someone reacts to your posts or comments</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.reactionsToPostOrComment}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, reactionsToPostOrComment: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Assignments and deadlines */}
                  <div className="notification-section-group">
                    <h4 className="notification-group-title">Assignments and deadlines</h4>
                    <div className="settings-notifications-list">
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Feedback and grades</h4>
                          <p className="notification-item-desc">When feedback or grades are posted</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.feedbackOrGrades}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, feedbackOrGrades: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">New course materials</h4>
                          <p className="notification-item-desc">When materials or resources are added</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.courseMaterialsAdded}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, courseMaterialsAdded: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Lecturer updates</h4>
                          <p className="notification-item-desc">Updates from your lecturers</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.lecturerUpdates}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, lecturerUpdates: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Messages and chats */}
                  <div className="notification-section-group">
                    <h4 className="notification-group-title">Messages and chats</h4>
                    <div className="settings-notifications-list">
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">New messages</h4>
                          <p className="notification-item-desc">When you receive a new message</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.newMessages}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, newMessages: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Added to group chat</h4>
                          <p className="notification-item-desc">When you're added to a new group chat</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.addedToGroupChat}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, addedToGroupChat: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Message reactions</h4>
                          <p className="notification-item-desc">When someone reacts to your messages</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.reactionsToMessage}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, reactionsToMessage: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Removed from chat</h4>
                          <p className="notification-item-desc">When you're removed from a chat</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.removedFromChat}
                            onChange={(e) => setNotificationSettings(prev => ({ ...prev, removedFromChat: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="settings-actions">
                    <button 
                      className="settings-save-btn"
                      onClick={() => alert('Notification preferences saved!')}
                    >
                      Save Preferences
                    </button>
                  </div>
                </div>
              )}
              {selectedSetting === 'privacy' && (
                <div className="settings-section">
                  <h3 className="settings-section-title">Privacy Settings</h3>
                  <p className="settings-section-description">Control who can see your information and interact with you.</p>
                  
                  <div className="notification-section-group">
                    <h4 className="notification-group-title">Profile Visibility</h4>
                    <div className="settings-notifications-list">
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Profile Visibility</h4>
                          <p className="notification-item-desc">Who can view your profile</p>
                        </div>
                        <select
                          className="settings-select"
                          value={privacySettings.profileVisibility}
                          onChange={(e) => setPrivacySettings(prev => ({ ...prev, profileVisibility: e.target.value }))}
                        >
                          <option value="everyone">Everyone</option>
                          <option value="followers">Followers Only</option>
                        </select>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Show Email Address</h4>
                          <p className="notification-item-desc">Allow others to see your email</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={privacySettings.showEmail}
                            onChange={(e) => setPrivacySettings(prev => ({ ...prev, showEmail: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Show Phone Number</h4>
                          <p className="notification-item-desc">Allow others to see your phone number</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={privacySettings.showPhone}
                            onChange={(e) => setPrivacySettings(prev => ({ ...prev, showPhone: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Allow Follower Requests</h4>
                          <p className="notification-item-desc">Let others send you follower requests</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={privacySettings.allowFollowerRequests}
                            onChange={(e) => setPrivacySettings(prev => ({ ...prev, allowFollowerRequests: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="notification-section-group">
                    <h4 className="notification-group-title">Content Privacy</h4>
                    <div className="settings-notifications-list">
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Who can see my posts</h4>
                          <p className="notification-item-desc">Control post visibility</p>
                        </div>
                        <select
                          className="settings-select"
                          value={privacySettings.whoCanSeeMyPosts}
                          onChange={(e) => setPrivacySettings(prev => ({ ...prev, whoCanSeeMyPosts: e.target.value }))}
                        >
                          <option value="public">Everyone</option>
                          <option value="followers">Followers Only</option>
                          <option value="private">Only Me</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="notification-section-group">
                    <h4 className="notification-group-title">Activity Status</h4>
                    <div className="settings-notifications-list">
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Show Online Status</h4>
                          <p className="notification-item-desc">Let others see when you're online</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={privacySettings.showOnlineStatus}
                            onChange={(e) => setPrivacySettings(prev => ({ ...prev, showOnlineStatus: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Read Receipts</h4>
                          <p className="notification-item-desc">Let others know when you've read their messages</p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={privacySettings.showReadReceipts}
                            onChange={(e) => setPrivacySettings(prev => ({ ...prev, showReadReceipts: e.target.checked }))}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="settings-actions">
                    <button 
                      className="settings-save-btn"
                      onClick={() => alert('Privacy settings saved!')}
                    >
                      Save Changes
                    </button>
                  </div>
                </div>
              )}
              {selectedSetting === 'security' && !securitySubPage && (
                <div className="settings-section">
                  <h3 className="settings-section-title">Security</h3>
                  <p className="settings-section-description">Manage your account security and data.</p>
                  <div className="settings-options-list">
                    <button 
                      className="settings-option-item"
                      onClick={() => setSecuritySubPage('password')}
                    >
                      <span>Change Password</span>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z" fill="#666"/>
                      </svg>
                    </button>
                    <button 
                      className="settings-option-item"
                      onClick={() => setSecuritySubPage('blocked')}
                    >
                      <span>Blocked Users</span>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z" fill="#666"/>
                      </svg>
                    </button>
                    <button 
                      className="settings-option-item"
                      onClick={() => setSecuritySubPage('sessions')}
                    >
                      <span>Active Sessions</span>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z" fill="#666"/>
                      </svg>
                    </button>
                    <button 
                      className="settings-option-item"
                      onClick={() => {
                        if (confirm('Download all your account data? This may take a few minutes.')) {
                          // Create a JSON blob with user data
                          const userData = {
                            accountData: accountData,
                            preferences: preferences,
                            privacySettings: privacySettings,
                            notificationSettings: notificationSettings,
                            exportDate: new Date().toISOString()
                          }
                          const dataStr = JSON.stringify(userData, null, 2)
                          const dataBlob = new Blob([dataStr], { type: 'application/json' })
                          const url = URL.createObjectURL(dataBlob)
                          const link = document.createElement('a')
                          link.href = url
                          link.download = `my-data-${new Date().toISOString().split('T')[0]}.json`
                          document.body.appendChild(link)
                          link.click()
                          document.body.removeChild(link)
                          URL.revokeObjectURL(url)
                          alert('Your data has been downloaded successfully!')
                        }
                      }}
                    >
                      <span>Download My Data</span>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z" fill="#666"/>
                      </svg>
                    </button>
                    <button 
                      className="settings-option-item settings-danger-option"
                      onClick={() => {
                        if (confirm('Are you sure you want to delete your account? A verification link will be sent to your email.')) {
                          // Generate a unique token for account deletion
                          const token = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
                          setDeleteAccountToken(token)
                          setDeleteAccountEmailSent(true)
                          
                          // Store token in localStorage temporarily
                          localStorage.setItem('deleteAccountToken', token)
                          localStorage.setItem('deleteAccountEmail', accountData.email)
                          
                          // Show the verification link (in development mode)
                          const verificationLink = `${window.location.origin}?deleteAccount=${token}`
                          alert(`Verification link sent to ${accountData.email}!\n\nDevelopment Mode - Your verification link:\n${verificationLink}\n\nClick this link to confirm account deletion.`)
                          
                          // Navigate to verification page
                          setCurrentPage(PAGES.DELETE_ACCOUNT_VERIFY)
                        }
                      }}
                    >
                      <span>Delete Account</span>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z" fill="#d32f2f"/>
                      </svg>
                    </button>
                  </div>
                </div>
              )}
              {/* ============================================
                  STUDENT 3: LINES 5233-7850
                  App.jsx: Lines 5233-7850 (2,618 lines)
                  App.css: Lines 3677-5514 (1,838 lines)
                  Includes: Settings (continuation), Library, Profile (partial)
                  ============================================ */}
              {selectedSetting === 'security' && securitySubPage === 'password' && (
                <div className="settings-section">
                  <button 
                    className="settings-back-btn"
                    onClick={() => setSecuritySubPage(null)}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M15.41 7.41L14 6L8 12L14 18L15.41 16.59L10.83 12L15.41 7.41Z" fill="#666"/>
                    </svg>
                    Back
                  </button>
                  <h3 className="settings-section-title">Change Password</h3>
                  <p className="settings-section-description">Update your password to keep your account secure.</p>
                  <div className="settings-form settings-password-form">
                    <PasswordInput
                      value={settingsCurrentPassword}
                      onChange={(e) => {
                        setSettingsCurrentPassword(e.target.value)
                        setSettingsPasswordError('')
                      }}
                      onBlur={() => {}}
                      error={settingsPasswordError}
                      placeholder="Current Password"
                      show={showCurrentPassword}
                      onToggle={() => setShowCurrentPassword(!showCurrentPassword)}
                      id="current-password-settings"
                    />
                    <PasswordInput
                      value={settingsNewPassword}
                      onChange={(e) => {
                        setSettingsNewPassword(e.target.value)
                        setSettingsPasswordError('')
                      }}
                      onBlur={() => {}}
                      error=""
                      placeholder="New Password"
                      show={showNewPasswordSettings}
                      onToggle={() => setShowNewPasswordSettings(!showNewPasswordSettings)}
                      id="new-password-settings"
                    />
                    <PasswordInput
                      value={settingsConfirmPassword}
                      onChange={(e) => {
                        setSettingsConfirmPassword(e.target.value)
                        setSettingsPasswordError('')
                      }}
                      onBlur={() => {}}
                      error=""
                      placeholder="Confirm New Password"
                      show={showConfirmPasswordSettings}
                      onToggle={() => setShowConfirmPasswordSettings(!showConfirmPasswordSettings)}
                      id="confirm-password-settings"
                    />
                    <div className="settings-actions">
                      <button 
                        className="settings-save-btn"
                        onClick={() => {
                          if (!settingsCurrentPassword) {
                            setSettingsPasswordError('Current password is required')
                            return
                          }
                          if (settingsNewPassword !== settingsConfirmPassword) {
                            setSettingsPasswordError('New passwords do not match')
                            return
                          }
                          if (settingsNewPassword.length < PASSWORD_MIN_LENGTH) {
                            setSettingsPasswordError(`Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
                            return
                          }
                          alert('Password changed successfully!')
                          setSettingsCurrentPassword('')
                          setSettingsNewPassword('')
                          setSettingsConfirmPassword('')
                          setSettingsPasswordError('')
                        }}
                      >
                        Change Password
                      </button>
                      <button 
                        className="settings-cancel-btn"
                        onClick={() => {
                          setSecuritySubPage(null)
                          setSettingsCurrentPassword('')
                          setSettingsNewPassword('')
                          setSettingsConfirmPassword('')
                          setSettingsPasswordError('')
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {selectedSetting === 'security' && securitySubPage === 'blocked' && (
                <div className="settings-section">
                  <button 
                    className="settings-back-btn"
                    onClick={() => setSecuritySubPage(null)}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M15.41 7.41L14 6L8 12L14 18L15.41 16.59L10.83 12L15.41 7.41Z" fill="#666"/>
                    </svg>
                    Back
                  </button>
                  <h3 className="settings-section-title">Blocked Users</h3>
                  <p className="settings-section-description">Users you have blocked will not be able to contact you or see your posts.</p>
                  {blockedUsers.length === 0 ? (
                    <div className="settings-empty-state">
                      <p>You haven't blocked any users yet.</p>
                    </div>
                  ) : (
                    <div className="blocked-users-list">
                      {blockedUsers.map(user => (
                        <div key={user.id} className="blocked-user-item">
                          <div className="blocked-user-info">
                            <div className="blocked-user-avatar">
                              <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                                <circle cx="20" cy="20" r="20" fill="#9E9E9E"/>
                                <path d="M20 12C17.79 12 16 13.79 16 16C16 18.21 17.79 20 20 20C22.21 20 24 18.21 24 16C24 13.79 22.21 12 20 12Z" fill="#FFFFFF"/>
                                <path d="M20 22C16.67 22 12 23.34 12 26.67V28H28V26.67C28 23.34 23.33 22 20 22Z" fill="#FFFFFF"/>
                              </svg>
                            </div>
                            <div className="blocked-user-details">
                              <h4 className="blocked-user-name">{user.name}</h4>
                              <p className="blocked-user-email">{user.email}</p>
                              <p className="blocked-user-date">Blocked on {user.blockedDate}</p>
                            </div>
                          </div>
                          <button 
                            className="blocked-user-unblock-btn"
                            onClick={() => {
                              if (confirm(`Unblock ${user.name}?`)) {
                                setBlockedUsers(blockedUsers.filter(u => u.id !== user.id))
                                alert(`${user.name} has been unblocked.`)
                              }
                            }}
                            aria-label={`Unblock ${user.name}`}
                          >
                            Unblock
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {selectedSetting === 'security' && securitySubPage === 'sessions' && (
                <div className="settings-section">
                  <button 
                    className="settings-back-btn"
                    onClick={() => setSecuritySubPage(null)}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M15.41 7.41L14 6L8 12L14 18L15.41 16.59L10.83 12L15.41 7.41Z" fill="#666"/>
                    </svg>
                    Back
                  </button>
                  <h3 className="settings-section-title">Active Sessions</h3>
                  <p className="settings-section-description">Manage devices where you're currently signed in. Sign out from any device you don't recognize.</p>
                  <div className="active-sessions-list">
                    {activeSessions.map(session => (
                      <div key={session.id} className="active-session-item">
                        <div className="session-info">
                          <div className="session-device-icon">
                            {session.device.includes('Chrome') ? (
                              <img src="/chrome.svg" alt="Chrome" width="24" height="24" />
                            ) : session.device.includes('Safari') ? (
                              <img src="/safari-icon.png" alt="Safari" width="24" height="24" />
                            ) : (
                              <img src="/firefox.svg" alt="Firefox" width="24" height="24" />
                            )}
                          </div>
                          <div className="session-details">
                            <h4 className="session-device">{session.device}</h4>
                            <p className="session-location">{session.location}</p>
                            <p className="session-time">Last active: {session.lastActive}</p>
                            {session.current && (
                              <span className="session-current-badge">Current Session</span>
                            )}
                          </div>
                        </div>
                        {!session.current && (
                          <button 
                            className="active-session-sign-out-btn"
                            onClick={() => {
                              if (confirm(`Sign out from ${session.device}?`)) {
                                setActiveSessions(activeSessions.filter(s => s.id !== session.id))
                                alert(`Signed out from ${session.device} successfully!`)
                              }
                            }}
                            aria-label={`Sign out from ${session.device}`}
                          >
                            Sign Out
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="settings-actions">
                    <button 
                      className="settings-danger-btn"
                      onClick={() => {
                        if (confirm('Sign out from all other devices?')) {
                          setActiveSessions(activeSessions.filter(s => s.current))
                          alert('Signed out from all other devices successfully!')
                        }
                      }}
                    >
                      Sign Out from All Other Devices
                    </button>
                  </div>
                </div>
              )}
              {selectedSetting === 'preferences' && (
                <div className="settings-section">
                  <h3 className="settings-section-title">Preferences</h3>
                  <p className="settings-section-description">Customize your experience on NPUAverse.am</p>
                  
                  <div className="notification-section-group">
                    <h4 className="notification-group-title">Language & Region</h4>
                    <div className="settings-notifications-list">
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Language</h4>
                          <p className="notification-item-desc">Choose your preferred language</p>
                        </div>
                        <select
                          className="settings-select"
                          value={preferences.language}
                          onChange={(e) => setPreferences(prev => ({ ...prev, language: e.target.value }))}
                        >
                          <option value="en">English</option>
                          <option value="hy">Հայերեն (Armenian)</option>
                          <option value="ru">Русский (Russian)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="notification-section-group">
                    <h4 className="notification-group-title">Appearance</h4>
                    <div className="settings-notifications-list">
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Theme</h4>
                          <p className="notification-item-desc">Choose your preferred theme</p>
                        </div>
                        <select
                          className="settings-select"
                          value={preferences.theme}
                          onChange={(e) => setPreferences(prev => ({ ...prev, theme: e.target.value }))}
                          disabled
                          style={{ cursor: 'not-allowed', opacity: 0.5 }}
                        >
                          <option value="light">Light</option>
                          <option value="dark">Dark</option>
                          <option value="auto">Auto (System)</option>
                        </select>
                      </div>
                    </div>
                  </div>


                  <div className="settings-actions">
                    <button 
                      className="settings-save-btn"
                      onClick={() => alert('Preferences saved!')}
                    >
                      Save Preferences
                    </button>
                  </div>
                </div>
              )}
              {selectedSetting === 'about' && (
                <div className="settings-section">
                  <h3 className="settings-section-title">About NPUAverse.am</h3>
                  <div className="about-content">
                    <div className="about-logo-section">
                      <img src="/Polytech_Logo.png" alt="NPUA Logo" className="about-logo" />
                      <h4 className="about-platform-name">NPUAverse.am</h4>
                    </div>
                    <div className="about-info">
                      <p className="about-text">
                        NPUAverse.am is the official social networking platform for the National Polytechnic University of Armenia (NPUA). 
                        Connect with students, professors, and staff in a secure and engaging environment.
                      </p>
                      <div className="about-details">
                        <div className="about-detail-item">
                          <strong>Version:</strong> 1.0.0
                        </div>
                        <div className="about-detail-item">
                          <strong>Platform:</strong> Web Application
                        </div>
                        <div className="about-detail-item">
                          <strong>Institution:</strong> National Polytechnic University of Armenia
                        </div>
                        <div className="about-detail-item">
                          <strong>Location:</strong> Yerevan, Armenia
                        </div>
                      </div>
                      <div className="about-features">
                        <h5 className="about-subtitle">Features</h5>
                        <ul className="about-features-list">
                          <li>Connect with students and professors</li>
                          <li>Share posts and announcements</li>
                          <li>Join subject-specific discussions</li>
                          <li>Access course materials and resources</li>
                          <li>Real-time messaging and notifications</li>
                          <li>Secure and private communication</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {selectedSetting === 'help' && (
                <div className="settings-section">
                  <h3 className="settings-section-title">Help & Support</h3>
                  <p className="settings-section-description">Find answers to common questions and get support.</p>
                  <div className="help-content">
                    <div className="help-section">
                      <h4 className="help-section-title">Frequently Asked Questions</h4>
                      <div className="help-faq-list">
                        <div className="help-faq-item">
                          <h5 className="help-faq-question">How do I reset my password?</h5>
                          <p className="help-faq-answer">
                            Click on "Forgot password?" on the sign-in page, enter your email address, and follow the instructions sent to your email.
                          </p>
                        </div>
                        <div className="help-faq-item">
                          <h5 className="help-faq-question">How do I change my profile picture?</h5>
                          <p className="help-faq-answer">
                            Go to Settings → Account, click on the camera icon on your profile picture, and upload a new image.
                          </p>
                        </div>
                        <div className="help-faq-item">
                          <h5 className="help-faq-question">How do I block a user?</h5>
                          <p className="help-faq-answer">
                            Go to the user's profile, click on the menu (three dots), and select "Block User". You can manage blocked users in Settings → Security → Blocked Users.
                          </p>
                        </div>
                        <div className="help-faq-item">
                          <h5 className="help-faq-question">How do I report inappropriate content?</h5>
                          <p className="help-faq-answer">
                            Click on the menu (three dots) on any post or message, select "Report", and provide details about the issue.
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="help-section">
                      <h4 className="help-section-title">Contact Support</h4>
                      <div className="help-contact-options">
                        <a href="mailto:info@polytechnic.am" className="help-contact-item">
                          <img src="/envelope.svg" alt="Email" width="24" height="24" />
                          <div>
                            <strong>Email Support</strong>
                            <p>info@polytechnic.am</p>
                          </div>
                        </a>
                        <a href="tel:010580102" className="help-contact-item">
                          <img src="/phone-call.svg" alt="Phone" width="24" height="24" />
                          <div>
                            <strong>Phone Support</strong>
                            <p>010580102</p>
                          </div>
                        </a>
                        <a href="https://polytech.am" target="_blank" rel="noopener noreferrer" className="help-contact-item">
                          <img src="/globe.svg" alt="Website" width="24" height="24" />
                          <div>
                            <strong>Visit Our Website</strong>
                            <p>polytech.am</p>
                          </div>
                        </a>
                      </div>
                    </div>
                    <div className="help-section">
                      <h4 className="help-section-title">Quick Links</h4>
                      <div className="help-links">
                        <a href="#" className="help-link">User Guide</a>
                        <a href="#" className="help-link">Privacy Policy</a>
                        <a href="#" className="help-link">Terms of Service</a>
                        <a href="#" className="help-link">Community Guidelines</a>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </main>
          </div>
        ) : activeNav === 'library' ? (
          <div className="library-container">
            <main className="library-main">
              <div className="library-header">
                <h2 className="library-title">Study Resources</h2>
                {userType === 'professor' && (
                  <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button 
                      className="library-upload-btn"
                      onClick={() => setShowManageCodesDialog(true)}
                      style={{ background: '#4CAF50' }}
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM13 17H11V15H13V17ZM13 13H11V7H13V13Z" fill="white"/>
                      </svg>
                      Manage Codes
                    </button>
                    <button 
                      className="library-upload-btn"
                      onClick={() => setShowManageViewersDialog(true)}
                      style={{ background: '#FF9800' }}
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M16 11C17.66 11 18.99 9.66 18.99 8C18.99 6.34 17.66 5 16 5C14.34 5 13 6.34 13 8C13 9.66 14.34 11 16 11ZM8 11C9.66 11 10.99 9.66 10.99 8C10.99 6.34 9.66 5 8 5C6.34 5 5 6.34 5 8C5 9.66 6.34 11 8 11ZM8 13C5.67 13 1 14.17 1 16.5V19H15V16.5C15 14.17 10.33 13 8 13ZM16 13C15.71 13 15.38 13.02 15.03 13.05C16.19 13.89 17 15.16 17 16.5V19H23V16.5C23 14.17 18.33 13 16 13Z" fill="white"/>
                      </svg>
                      Manage Viewers ({joinRequests.filter(r => r.status === 'pending').length})
                    </button>
                    <button 
                      className="library-upload-btn"
                      onClick={() => setShowUploadForm(true)}
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M19 13H13V19H11V13H5V11H11V5H13V11H19V13Z" fill="white"/>
                      </svg>
                      Add Resource
                    </button>
                  </div>
                )}
              </div>
              
              <div className="library-filters">
                {userType === 'student' && (
                  <div className="library-filter-group">
                    <label htmlFor="group-filter" className="library-filter-label">Group</label>
                    <select
                      id="group-filter"
                      className="library-filter-select"
                      value={selectedGroup}
                      onChange={(e) => setSelectedGroup(e.target.value)}
                    >
                      <option value="">All Groups</option>
                      {AVAILABLE_GROUP_NUMBERS.map(group => (
                        <option key={group} value={group}>{group}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="library-filter-group">
                  <label htmlFor="subject-filter" className="library-filter-label">Subject</label>
                  <select
                    id="subject-filter"
                    className="library-filter-select"
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                  >
                    <option value="">All Subjects</option>
                    {AVAILABLE_SUBJECTS.map(subject => (
                      <option key={subject} value={subject}>{subject}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Separator between filters and content */}
              <div style={{ 
                height: '1px', 
                background: '#e0e0e0', 
                margin: '0.75rem 0',
                width: '100%'
              }}></div>

              {showUploadForm && userType === 'professor' && (
                <div className="library-upload-form">
                  <div className="library-upload-header">
                    <h3 className="library-upload-title">Add New Resource</h3>
                    <button 
                      className="library-upload-close"
                      onClick={() => {
                        setShowUploadForm(false)
                        setUploadFormData({
                          title: '',
                          type: 'link',
                          url: '',
                          description: '',
                          subject: '',
                          groups: []
                        })
                      }}
                      aria-label="Close upload form"
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z" fill="#666"/>
                      </svg>
                    </button>
                  </div>
                  <div className="library-upload-body">
                    <div className="library-form-field">
                      <label htmlFor="resource-title" className="library-form-label">Title *</label>
                      <input
                        type="text"
                        id="resource-title"
                        className="library-form-input"
                        value={uploadFormData.title}
                        onChange={(e) => setUploadFormData(prev => ({ ...prev, title: e.target.value }))}
                        placeholder="Enter resource title"
                      />
                    </div>
                    <div className="library-form-field">
                      <label htmlFor="resource-type" className="library-form-label">Type *</label>
                      <select
                        id="resource-type"
                        className="library-form-input"
                        value={uploadFormData.type}
                        onChange={(e) => setUploadFormData(prev => ({ ...prev, type: e.target.value }))}
                      >
                        <option value="youtube">YouTube Video</option>
                        <option value="link">Link</option>
                        <option value="book">Book</option>
                        <option value="presentation">Presentation</option>
                      </select>
                    </div>
                    <div className="library-form-field">
                      <label htmlFor="resource-url" className="library-form-label">URL *</label>
                      <input
                        type="url"
                        id="resource-url"
                        className="library-form-input"
                        value={uploadFormData.url}
                        onChange={(e) => setUploadFormData(prev => ({ ...prev, url: e.target.value }))}
                        placeholder="https://..."
                      />
                    </div>
                    <div className="library-form-field">
                      <label htmlFor="resource-description" className="library-form-label">Description</label>
                      <textarea
                        id="resource-description"
                        className="library-form-textarea"
                        rows="3"
                        value={uploadFormData.description}
                        onChange={(e) => setUploadFormData(prev => ({ ...prev, description: e.target.value }))}
                        placeholder="Describe the resource..."
                      />
                    </div>
                    <div className="library-form-field">
                      <label htmlFor="resource-subject" className="library-form-label">Subject *</label>
                      <select
                        id="resource-subject"
                        className="library-form-input"
                        value={uploadFormData.subject}
                        onChange={(e) => setUploadFormData(prev => ({ ...prev, subject: e.target.value }))}
                      >
                        <option value="">Select Subject</option>
                        {AVAILABLE_SUBJECTS.map(subject => (
                          <option key={subject} value={subject}>{subject}</option>
                        ))}
                      </select>
                    </div>
                    <div className="library-form-field">
                      <label className="library-form-label">Groups *</label>
                      <div className="library-groups-selector">
                        {AVAILABLE_GROUP_NUMBERS.map(group => (
                          <label key={group} className="library-group-checkbox">
                            <input
                              type="checkbox"
                              checked={uploadFormData.groups.includes(group)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setUploadFormData(prev => ({
                                    ...prev,
                                    groups: [...prev.groups, group]
                                  }))
                                } else {
                                  setUploadFormData(prev => ({
                                    ...prev,
                                    groups: prev.groups.filter(g => g !== group)
                                  }))
                                }
                              }}
                            />
                            <span>{group}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="library-upload-actions">
                      <button 
                        className="library-upload-submit"
                        onClick={() => {
                          if (!uploadFormData.title || !uploadFormData.url || !uploadFormData.subject || uploadFormData.groups.length === 0) {
                            alert('Please fill in all required fields')
                            return
                          }
                          alert('Resource added successfully!')
                          setShowUploadForm(false)
                          setUploadFormData({
                            title: '',
                            type: 'link',
                            url: '',
                            description: '',
                            subject: '',
                            groups: []
                          })
                        }}
                      >
                        Add Resource
                      </button>
                      <button 
                        className="library-upload-cancel"
                        onClick={() => {
                          setShowUploadForm(false)
                          setUploadFormData({
                            title: '',
                            type: 'link',
                            url: '',
                            description: '',
                            subject: '',
                            groups: []
                          })
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {userType === 'professor' ? (
                // Professors see all resources directly
                <>
                  {/* Join Requests by Subject Section */}
                  {joinRequests.filter(r => r.status === 'pending').length > 0 && (
                    <div style={{ marginBottom: '2rem' }}>
                      <h3 className="library-section-title">Join Requests by Subject</h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {(() => {
                          // Group join requests by subject
                          const requestsBySubject = {}
                          joinRequests
                            .filter(r => r.status === 'pending')
                            .forEach(request => {
                              if (!requestsBySubject[request.subject]) {
                                requestsBySubject[request.subject] = []
                              }
                              requestsBySubject[request.subject].push(request)
                            })
                          
                          return Object.entries(requestsBySubject)
                            .sort((a, b) => a[0].localeCompare(b[0]))
                            .map(([subject, requests]) => (
                              <div key={subject} style={{ 
                                padding: '1rem', 
                                background: '#f9f9f9', 
                                borderRadius: '12px', 
                                border: '1px solid #e0e0e0' 
                              }}>
                                <div style={{ 
                                  display: 'flex', 
                                  justifyContent: 'space-between', 
                                  alignItems: 'center', 
                                  marginBottom: '0.75rem' 
                                }}>
                                  <h4 style={{ 
                                    margin: 0, 
                                    fontSize: '1.125rem', 
                                    fontWeight: '600', 
                                    color: '#00357A' 
                                  }}>
                                    {subject}
                                  </h4>
                                  <span style={{ 
                                    padding: '0.25rem 0.75rem', 
                                    borderRadius: '12px', 
                                    fontSize: '0.875rem', 
                                    fontWeight: '600',
                                    background: '#ffc107',
                                    color: 'white'
                                  }}>
                                    {requests.length} {requests.length === 1 ? 'request' : 'requests'}
                                  </span>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                  {requests.map(request => (
                                    <div key={request.id} style={{ 
                                      padding: '0.875rem', 
                                      background: 'white', 
                                      borderRadius: '8px', 
                                      border: '1px solid #e0e0e0',
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center'
                                    }}>
                                      <div style={{ flex: 1 }}>
                                        <div style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
                                          {request.studentName}
                                        </div>
                                        <div style={{ fontSize: '0.875rem', color: '#666', marginBottom: '0.25rem' }}>
                                          {request.studentEmail}
                                        </div>
                                        <div style={{ fontSize: '0.875rem', color: '#666' }}>
                                          Group: <strong>{request.group}</strong>
                                        </div>
                                      </div>
                                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                                        <button
                                          className="library-upload-submit"
                                          onClick={() => {
                                            const accessKey = `${request.group}-${request.subject}`
                                            setJoinRequests(prev => prev.map(r => 
                                              r.id === request.id ? { ...r, status: 'approved' } : r
                                            ))
                                            setGrantedAccess(prev => new Set([...prev, accessKey]))
                                            alert(`Access granted to ${request.studentName}`)
                                          }}
                                          style={{ padding: '0.5rem 1rem', fontSize: '0.875rem', background: '#28a745' }}
                                        >
                                          Approve
                                        </button>
                                        <button
                                          className="library-upload-cancel"
                                          onClick={() => {
                                            setJoinRequests(prev => prev.map(r => 
                                              r.id === request.id ? { ...r, status: 'rejected' } : r
                                            ))
                                            alert('Request rejected')
                                          }}
                                          style={{ padding: '0.5rem 1rem', fontSize: '0.875rem' }}
                                        >
                                          Reject
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))
                        })()}
                      </div>
                    </div>
                  )}
                  
                  <div className="library-resources-list">
                    {resources
                      .filter(resource => {
                        if (selectedSubject && resource.subject !== selectedSubject) return false
                        if (selectedGroup && !resource.groups.includes(selectedGroup)) return false
                        return true
                      })
                      .map(resource => (
                        <div key={resource.id} className="library-resource-item">
                          <div className="resource-icon">
                            {resource.type === 'youtube' && (
                              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <path d="M10 16.5L16 12L10 7.5V16.5ZM21.56 7.17C21.69 7.64 21.78 8.27 21.84 9.07C21.91 9.87 21.94 10.56 21.94 11.16L22 12C22 14.19 21.84 15.8 21.56 16.83C21.31 17.73 20.73 18.31 19.83 18.56C19.36 18.69 18.5 18.78 17.18 18.84C15.88 18.91 14.69 18.94 13.59 18.94L12 19C7.81 19 5.2 18.84 4.17 18.56C3.27 18.31 2.69 17.73 2.44 16.83C2.31 16.36 2.22 15.73 2.16 14.93C2.09 14.13 2.06 13.44 2.06 12.84L2 12C2 9.81 2.16 8.2 2.44 7.17C2.69 6.27 3.27 5.69 4.17 5.44C4.64 5.31 5.5 5.22 6.82 5.16C8.12 5.09 9.31 5.06 10.41 5.06L12 5C16.19 5 18.8 5.16 19.83 5.44C20.73 5.69 21.31 6.27 21.56 7.17Z" fill="#FF0000"/>
                              </svg>
                            )}
                            {resource.type === 'link' && (
                              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <path d="M3.9 12C3.9 10.29 5.29 8.9 7 8.9H11V7H7C4.24 7 2 9.24 2 12C2 14.76 4.24 17 7 17H11V15.1H7C5.29 15.1 3.9 13.71 3.9 12ZM8 13H16V11H8V13ZM17 7H13V8.9H17C18.71 8.9 20.1 10.29 20.1 12C20.1 13.71 18.71 15.1 17 15.1H13V17H17C19.76 17 22 14.76 22 12C22 9.24 19.76 7 17 7Z" fill="#2196F3"/>
                              </svg>
                            )}
                            {resource.type === 'book' && (
                              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <path d="M18 2H6C4.9 2 4 2.9 4 4V20C4 21.1 4.9 22 6 22H18C19.1 22 20 21.1 20 20V4C20 2.9 19.1 2 18 2ZM18 20H6V4H18V20Z" fill="#4CAF50"/>
                                <path d="M8 6H16V8H8V6ZM8 10H16V12H8V10ZM8 14H13V16H8V14Z" fill="#4CAF50"/>
                              </svg>
                            )}
                            {resource.type === 'presentation' && (
                              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <path d="M2 2V22H22V2H2ZM20 20H4V4H20V20Z" fill="#FF9800"/>
                                <path d="M6 6H18V8H6V6ZM6 10H18V12H6V10ZM6 14H14V16H6V14Z" fill="#FF9800"/>
                              </svg>
                            )}
                          </div>
                          <div className="resource-content">
                            <div className="resource-header">
                              <h3 className="resource-title">{resource.title}</h3>
                              <span className={`resource-type-badge ${resource.type}`}>
                                {resource.type === 'youtube' ? 'YouTube' : resource.type === 'link' ? 'Link' : resource.type === 'book' ? 'Book' : 'Presentation'}
                              </span>
                            </div>
                            <p className="resource-description">{resource.description}</p>
                            <div className="resource-meta">
                              <span className="resource-subject">{resource.subject}</span>
                              <span className="resource-groups">{resource.groups.join(', ')}</span>
                              <span className="resource-author">By {resource.author}</span>
                              <span className="resource-date">{new Date(resource.date).toLocaleDateString()}</span>
                            </div>
                            <a 
                              href={resource.url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="resource-link-btn"
                            >
                              {resource.type === 'youtube' ? 'Watch Video' : resource.type === 'book' ? 'Download Book' : resource.type === 'presentation' ? 'Download Presentation' : 'Open Link'}
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <path d="M19 19H5V5H12V3H5C3.89 3 3 3.9 3 5V19C3 20.1 3.89 21 5 21H19C20.1 21 21 20.1 21 19V12H19V19ZM14 3V5H17.59L7.76 14.83L9.17 16.24L19 6.41V10H21V3H14Z" fill="currentColor"/>
                              </svg>
                            </a>
                          </div>
                        </div>
                      ))}
                  </div>
                  {resources.filter(resource => {
                    if (selectedSubject && resource.subject !== selectedSubject) return false
                    if (selectedGroup && !resource.groups.includes(selectedGroup)) return false
                    return true
                  }).length === 0 && (
                    <div className="library-empty-state">
                      <p>No resources found. Add a resource to get started!</p>
                    </div>
                  )}
                </>
              ) : (
                // Students see group-subject combinations
                <>
                  {selectedGroupSubject ? (
                    // Show resources for selected group-subject if access granted
                    (() => {
                      const accessKey = `${selectedGroupSubject.group}-${selectedGroupSubject.subject}`
                      
                      // Check if student has an approved request - automatically grant access
                      const currentStudentEmail = accountData.email || 'student@polytechnic.am'
                      const approvedRequest = joinRequests.find(r => 
                        r.group === selectedGroupSubject.group &&
                        r.subject === selectedGroupSubject.subject &&
                        r.studentEmail === currentStudentEmail &&
                        r.status === 'approved'
                      )
                      
                      // If there's an approved request, grant access
                      if (approvedRequest && !grantedAccess.has(accessKey)) {
                        setGrantedAccess(prev => new Set([...prev, accessKey]))
                      }
                      
                      const hasAccess = grantedAccess.has(accessKey)
                      
                      if (!hasAccess) {
                        // Check if student has a pending/approved/rejected request for this group-subject
                        const existingRequest = joinRequests.find(r => 
                          r.group === selectedGroupSubject.group &&
                          r.subject === selectedGroupSubject.subject &&
                          r.studentEmail === currentStudentEmail
                        )
                        
                        return (
                          <>
                            <div style={{ marginBottom: '20px' }}>
                              <button
                                className="library-back-btn"
                                onClick={() => setSelectedGroupSubject(null)}
                                style={{ background: '#666', padding: '8px 16px', borderRadius: '8px', border: 'none', color: 'white', cursor: 'pointer' }}
                              >
                                ← Back to Groups
                              </button>
                              <h3 style={{ marginTop: '16px', fontSize: '20px' }}>
                                {selectedGroupSubject.group} - {selectedGroupSubject.subject}
                              </h3>
                            </div>
                          <div className="library-empty-state">
                            <p>You need access to view resources for {selectedGroupSubject.group} - {selectedGroupSubject.subject}</p>
                              {existingRequest && (
                                <div style={{ 
                                  padding: '1rem', 
                                  background: existingRequest.status === 'pending' ? '#fff3cd' : existingRequest.status === 'approved' ? '#d4edda' : '#f8d7da', 
                                  borderRadius: '8px', 
                                  border: `1px solid ${existingRequest.status === 'pending' ? '#ffc107' : existingRequest.status === 'approved' ? '#28a745' : '#dc3545'}`,
                                  marginBottom: '1rem',
                                  textAlign: 'center'
                                }}>
                                  <div style={{ 
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.5rem',
                                    padding: '0.5rem 1rem', 
                                    borderRadius: '12px', 
                                    fontSize: '0.875rem', 
                                    fontWeight: '600',
                                    background: existingRequest.status === 'pending' ? '#ffc107' : existingRequest.status === 'approved' ? '#28a745' : '#dc3545',
                                    color: 'white',
                                    marginBottom: '0.5rem'
                                  }}>
                                    {existingRequest.status === 'pending' && (
                                      <img src="/hourglass.png" alt="Pending" width="16" height="16" />
                                    )}
                                    {existingRequest.status === 'approved' && (
                                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                        <path d="M9 16.17L4.83 12L3.41 13.41L9 19L21 7L19.59 5.59L9 16.17Z" fill="currentColor"/>
                                      </svg>
                                    )}
                                    {existingRequest.status === 'rejected' && (
                                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                        <path d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z" fill="currentColor"/>
                                      </svg>
                                    )}
                                    <span>
                                      {existingRequest.status === 'pending' ? 'Pending' : existingRequest.status === 'approved' ? 'Approved' : 'Rejected'}
                                    </span>
                                  </div>
                                  <p style={{ margin: '0.5rem 0', color: '#666', fontSize: '0.9rem' }}>
                                    {existingRequest.status === 'pending' 
                                      ? 'Your join request is pending. The professor will review it soon.' 
                                      : existingRequest.status === 'approved'
                                      ? 'Your request has been approved! You should now have access.'
                                      : 'Your request was rejected. You can try sending a new request.'}
                                  </p>
                                </div>
                              )}
                              <div style={{ display: 'flex', flexDirection: 'row', gap: '0.75rem', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', marginTop: existingRequest ? '0' : '0' }}>
                            <button
                              className="library-access-btn"
                              onClick={() => {
                                setCodeDialogGroupSubject(selectedGroupSubject)
                                setShowCodeDialog(true)
                              }}
                            >
                              Enter Access Code
                            </button>
                                {existingRequest && existingRequest.status === 'pending' ? (
                                  <button
                                    className="library-join-request-btn"
                                    onClick={() => {
                                      if (confirm('Are you sure you want to cancel your join request?')) {
                                        setJoinRequests(prev => prev.filter(r => r.id !== existingRequest.id))
                                        alert('Join request cancelled.')
                                      }
                                    }}
                                    style={{ background: '#dc3545' }}
                                  >
                                    Cancel Request
                                  </button>
                                ) : existingRequest && existingRequest.status === 'rejected' ? (
                            <button
                              className="library-join-request-btn"
                              onClick={() => {
                                setJoinRequestGroupSubject(selectedGroupSubject)
                                setShowJoinRequestDialog(true)
                              }}
                            >
                                    Send New Request
                            </button>
                                ) : !existingRequest && (
                            <button
                                    className="library-join-request-btn"
                                    onClick={() => {
                                      setJoinRequestGroupSubject(selectedGroupSubject)
                                      setShowJoinRequestDialog(true)
                                    }}
                                  >
                                    Send Join Request
                            </button>
                                )}
                          </div>
                            </div>
                          </>
                        )
                      }
                      
                      const filteredResources = resources.filter(resource => 
                        resource.subject === selectedGroupSubject.subject &&
                        resource.groups.includes(selectedGroupSubject.group)
                      )
                      
                      return (
                        <>
                          <div style={{ marginBottom: '20px' }}>
                            <button
                              className="library-back-btn"
                              onClick={() => setSelectedGroupSubject(null)}
                              style={{ background: '#666', padding: '8px 16px', borderRadius: '8px', border: 'none', color: 'white', cursor: 'pointer' }}
                            >
                              ← Back to Groups
                            </button>
                            <h3 style={{ marginTop: '16px', fontSize: '20px' }}>
                              {selectedGroupSubject.group} - {selectedGroupSubject.subject}
                            </h3>
                          </div>
                          <div className="library-resources-list">
                            {filteredResources.map(resource => (
                              <div key={resource.id} className="library-resource-item">
                                <div className="resource-icon">
                                  {resource.type === 'youtube' && (
                                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                      <path d="M10 16.5L16 12L10 7.5V16.5ZM21.56 7.17C21.69 7.64 21.78 8.27 21.84 9.07C21.91 9.87 21.94 10.56 21.94 11.16L22 12C22 14.19 21.84 15.8 21.56 16.83C21.31 17.73 20.73 18.31 19.83 18.56C19.36 18.69 18.5 18.78 17.18 18.84C15.88 18.91 14.69 18.94 13.59 18.94L12 19C7.81 19 5.2 18.84 4.17 18.56C3.27 18.31 2.69 17.73 2.44 16.83C2.31 16.36 2.22 15.73 2.16 14.93C2.09 14.13 2.06 13.44 2.06 12.84L2 12C2 9.81 2.16 8.2 2.44 7.17C2.69 6.27 3.27 5.69 4.17 5.44C4.64 5.31 5.5 5.22 6.82 5.16C8.12 5.09 9.31 5.06 10.41 5.06L12 5C16.19 5 18.8 5.16 19.83 5.44C20.73 5.69 21.31 6.27 21.56 7.17Z" fill="#FF0000"/>
                                    </svg>
                                  )}
                                  {resource.type === 'link' && (
                                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                      <path d="M3.9 12C3.9 10.29 5.29 8.9 7 8.9H11V7H7C4.24 7 2 9.24 2 12C2 14.76 4.24 17 7 17H11V15.1H7C5.29 15.1 3.9 13.71 3.9 12ZM8 13H16V11H8V13ZM17 7H13V8.9H17C18.71 8.9 20.1 10.29 20.1 12C20.1 13.71 18.71 15.1 17 15.1H13V17H17C19.76 17 22 14.76 22 12C22 9.24 19.76 7 17 7Z" fill="#2196F3"/>
                                    </svg>
                                  )}
                                  {resource.type === 'book' && (
                                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                      <path d="M18 2H6C4.9 2 4 2.9 4 4V20C4 21.1 4.9 22 6 22H18C19.1 22 20 21.1 20 20V4C20 2.9 19.1 2 18 2ZM18 20H6V4H18V20Z" fill="#4CAF50"/>
                                      <path d="M8 6H16V8H8V6ZM8 10H16V12H8V10ZM8 14H13V16H8V14Z" fill="#4CAF50"/>
                                    </svg>
                                  )}
                                  {resource.type === 'presentation' && (
                                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                      <path d="M2 2V22H22V2H2ZM20 20H4V4H20V20Z" fill="#FF9800"/>
                                      <path d="M6 6H18V8H6V6ZM6 10H18V12H6V10ZM6 14H14V16H6V14Z" fill="#FF9800"/>
                                    </svg>
                                  )}
                                </div>
                                <div className="resource-content">
                                  <div className="resource-header">
                                    <h3 className="resource-title">{resource.title}</h3>
                                    <span className={`resource-type-badge ${resource.type}`}>
                                      {resource.type === 'youtube' ? 'YouTube' : resource.type === 'link' ? 'Link' : resource.type === 'book' ? 'Book' : 'Presentation'}
                                    </span>
                                  </div>
                                  <p className="resource-description">{resource.description}</p>
                                  <div className="resource-meta">
                                    <span className="resource-subject">{resource.subject}</span>
                                    <span className="resource-groups">{resource.groups.join(', ')}</span>
                                    <span className="resource-author">By {resource.author}</span>
                                    <span className="resource-date">{new Date(resource.date).toLocaleDateString()}</span>
                                  </div>
                                  <a 
                                    href={resource.url} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="resource-link-btn"
                                  >
                                    {resource.type === 'youtube' ? 'Watch Video' : resource.type === 'book' ? 'Download Book' : resource.type === 'presentation' ? 'Download Presentation' : 'Open Link'}
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                      <path d="M19 19H5V5H12V3H5C3.89 3 3 3.9 3 5V19C3 20.1 3.89 21 5 21H19C20.1 21 21 20.1 21 19V12H19V19ZM14 3V5H17.59L7.76 14.83L9.17 16.24L19 6.41V10H21V3H14Z" fill="currentColor"/>
                                    </svg>
                                  </a>
                                </div>
                              </div>
                            ))}
                          </div>
                          {filteredResources.length === 0 && (
                            <div className="library-empty-state">
                              <p>No resources available for this group and subject.</p>
                            </div>
                          )}
                        </>
                      )
                    })()
                  ) : (
                    // Show list of group-subject combinations organized by sections
                    (() => {
                      // Get unique group-subject combinations from resources
                      const combinations = new Set()
                      resources.forEach(resource => {
                        resource.groups.forEach(group => {
                          combinations.add(JSON.stringify({ group, subject: resource.subject }))
                        })
                      })
                      
                      const groupSubjectList = Array.from(combinations)
                        .map(comb => JSON.parse(comb))
                        .filter(comb => {
                          if (selectedSubject && comb.subject !== selectedSubject) return false
                          if (selectedGroup && comb.group !== selectedGroup) return false
                          return true
                        })
                        .sort((a, b) => {
                          if (a.group !== b.group) return a.group.localeCompare(b.group)
                          return a.subject.localeCompare(b.subject)
                        })
                      
                      const currentStudentEmail = accountData.email || 'student@polytechnic.am'
                      
                      // Separate into sections
                      const allResources = groupSubjectList
                      const resourcesWithAccess = groupSubjectList.filter(comb => {
                        const accessKey = `${comb.group}-${comb.subject}`
                        return grantedAccess.has(accessKey)
                      })
                      const pendingResources = groupSubjectList.filter(comb => {
                        const pendingRequest = joinRequests.find(r => 
                          r.group === comb.group &&
                          r.subject === comb.subject &&
                          r.studentEmail === currentStudentEmail &&
                          r.status === 'pending'
                        )
                        return pendingRequest && !grantedAccess.has(`${comb.group}-${comb.subject}`)
                      })
                      
                      // Filter resources based on selected filter
                      let filteredList = []
                      switch (resourceFilter) {
                        case 'my-resources':
                          filteredList = resourcesWithAccess
                          break
                        case 'pending':
                          filteredList = pendingResources
                          break
                        case 'all':
                        default:
                          filteredList = allResources
                          break
                      }
                      
                      const renderResourceItem = (comb, index) => {
                            const accessKey = `${comb.group}-${comb.subject}`
                            const hasAccess = grantedAccess.has(accessKey)
                        const pendingRequest = joinRequests.find(r => 
                          r.group === comb.group &&
                          r.subject === comb.subject &&
                          r.studentEmail === currentStudentEmail &&
                          r.status === 'pending'
                        )
                            
                            return (
                              <div 
                                key={index} 
                                className="library-resource-item"
                                style={{ cursor: 'pointer' }}
                                onClick={() => setSelectedGroupSubject(comb)}
                              >
                                <div className="resource-content">
                                  <div className="resource-header">
                                    <h3 className="resource-title">{comb.group} - {comb.subject}</h3>
                                {resourceFilter === 'all' && hasAccess && (
                                      <span className="resource-type-badge" style={{ background: '#4CAF50' }}>
                                        Access Granted
                                      </span>
                                    )}
                                {resourceFilter === 'all' && !hasAccess && pendingRequest && (
                                  <span className="resource-type-badge" style={{ background: '#ffc107', color: '#000' }}>
                                    <img src="/hourglass.png" alt="Pending" width="14" height="14" style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                                    Pending
                                      </span>
                                    )}
                                  </div>
                                  <p className="resource-description">
                                    {hasAccess 
                                      ? 'Click to view resources' 
                                  : pendingRequest
                                  ? 'Your request is pending'
                                      : 'Click to request access'}
                                  </p>
                                </div>
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style={{ marginLeft: 'auto' }}>
                                  <path d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z" fill="#666"/>
                                </svg>
                              </div>
                            )
                      }
                      
                      return (
                        <>
                          {/* Resource Filter Tabs */}
                          <div className="chat-filters" role="tablist" style={{ marginBottom: '0.75rem' }}>
                            <button 
                              className={`chat-filter-btn ${resourceFilter === 'all' ? 'active' : ''}`}
                              onClick={() => setResourceFilter('all')}
                              role="tab"
                              aria-selected={resourceFilter === 'all'}
                            >
                              All
                            </button>
                            <button 
                              className={`chat-filter-btn ${resourceFilter === 'my-resources' ? 'active' : ''}`}
                              onClick={() => setResourceFilter('my-resources')}
                              role="tab"
                              aria-selected={resourceFilter === 'my-resources'}
                            >
                              My Resources
                            </button>
                            <button 
                              className={`chat-filter-btn ${resourceFilter === 'pending' ? 'active' : ''}`}
                              onClick={() => setResourceFilter('pending')}
                              role="tab"
                              aria-selected={resourceFilter === 'pending'}
                            >
                              Pending Requests
                            </button>
                        </div>
                          
                          {/* Filtered Resources List */}
                          <div className="library-resources-list">
                            {filteredList.length > 0 ? (
                              filteredList.map((comb, index) => renderResourceItem(comb, index))
                            ) : (
                              <div className="library-empty-state">
                                <p>
                                  {resourceFilter === 'all' 
                                    ? 'No resources available.' 
                                    : resourceFilter === 'my-resources'
                                    ? 'You don\'t have access to any resources yet.'
                                    : 'No pending requests.'}
                                </p>
                              </div>
                            )}
                          </div>
                        </>
                      )
                    })()
                  )}
                </>
              )}

              {/* Code Entry Dialog */}
              {showCodeDialog && codeDialogGroupSubject && (
                <>
                  <div 
                    style={{ 
                      position: 'fixed', 
                      top: 0, 
                      left: 0, 
                      right: 0, 
                      bottom: 0, 
                      backgroundColor: 'rgba(0, 0, 0, 0.5)', 
                      zIndex: 999 
                    }}
                    onClick={() => {
                      setShowCodeDialog(false)
                      setCodeInput('')
                      setCodeDialogGroupSubject(null)
                    }}
                  />
                  <div className="library-upload-form" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 1000, maxWidth: '500px', width: '90%' }}>
                  <div className="library-upload-header">
                    <h3 className="library-upload-title">Enter Access Code</h3>
                    <button 
                      className="library-upload-close"
                      onClick={() => {
                        setShowCodeDialog(false)
                        setCodeInput('')
                        setCodeDialogGroupSubject(null)
                      }}
                      aria-label="Close dialog"
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z" fill="#666"/>
                      </svg>
                    </button>
                  </div>
                  <div className="library-upload-body">
                    <p style={{ marginBottom: '16px', color: '#666' }}>
                      Enter the access code for <strong>{codeDialogGroupSubject.group} - {codeDialogGroupSubject.subject}</strong>
                    </p>
                    <div className="library-form-field">
                      <label htmlFor="access-code" className="library-form-label">Access Code *</label>
                      <input
                        type="text"
                        id="access-code"
                        className="library-form-input"
                        value={codeInput}
                        onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                        placeholder="Enter code"
                        autoFocus
                      />
                    </div>
                    <div className="library-upload-actions">
                      <button 
                        className="library-upload-submit"
                        onClick={() => {
                          const accessKey = `${codeDialogGroupSubject.group}-${codeDialogGroupSubject.subject}`
                          const expectedCode = resourceAccessCodes[accessKey]
                          
                          if (codeInput.trim().toUpperCase() === expectedCode) {
                            setGrantedAccess(prev => new Set([...prev, accessKey]))
                            setShowCodeDialog(false)
                            setCodeInput('')
                            setCodeDialogGroupSubject(null)
                            alert('Access granted! You can now view the resources.')
                          } else {
                            alert('Invalid code. Please try again.')
                            setCodeInput('')
                          }
                        }}
                      >
                        Submit
                      </button>
                      <button 
                        className="library-upload-cancel"
                        onClick={() => {
                          setShowCodeDialog(false)
                          setCodeInput('')
                          setCodeDialogGroupSubject(null)
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
                </>
              )}

              {/* Join Request Dialog */}
              {showJoinRequestDialog && joinRequestGroupSubject && (
                <>
                  <div 
                    style={{ 
                      position: 'fixed', 
                      top: 0, 
                      left: 0, 
                      right: 0, 
                      bottom: 0, 
                      backgroundColor: 'rgba(0, 0, 0, 0.5)', 
                      zIndex: 999 
                    }}
                    onClick={() => {
                      setShowJoinRequestDialog(false)
                      setJoinRequestGroupSubject(null)
                    }}
                  />
                  <div className="library-upload-form" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 1000, maxWidth: '500px', width: '90%' }}>
                  <div className="library-upload-header">
                    <h3 className="library-upload-title">Send Join Request</h3>
                    <button 
                      className="library-upload-close"
                      onClick={() => {
                        setShowJoinRequestDialog(false)
                        setJoinRequestGroupSubject(null)
                      }}
                      aria-label="Close dialog"
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z" fill="#666"/>
                      </svg>
                    </button>
                  </div>
                  <div className="library-upload-body">
                    <p style={{ marginBottom: '16px', color: '#666' }}>
                      You don't have access to <strong>{joinRequestGroupSubject.group} - {joinRequestGroupSubject.subject}</strong>. 
                      Send a join request to the professor to access the resources.
                    </p>
                    <div className="library-upload-actions">
                      <button 
                        className="library-upload-submit"
                        onClick={() => {
                          const joinRequest = {
                            id: Date.now(),
                            group: joinRequestGroupSubject.group,
                            subject: joinRequestGroupSubject.subject,
                            studentName: `${accountData.name} ${accountData.surname}`,
                            studentEmail: accountData.email || 'student@polytechnic.am',
                            date: new Date().toISOString(),
                            status: 'pending' // pending, approved, rejected
                          }
                          
                          // Add to joinRequests array (professors can see this)
                          setJoinRequests(prev => [...prev, joinRequest])
                          alert('Join request sent! The professor will review your request.')
                          setShowJoinRequestDialog(false)
                          setJoinRequestGroupSubject(null)
                        }}
                      >
                        Send Request
                      </button>
                      <button 
                        className="library-upload-cancel"
                        onClick={() => {
                          setShowJoinRequestDialog(false)
                          setJoinRequestGroupSubject(null)
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
                </>
              )}

              {/* Manage Codes Dialog - For Professors */}
              {showManageCodesDialog && userType === 'professor' && (
                <>
                  <div 
                    style={{ 
                      position: 'fixed', 
                      top: 0, 
                      left: 0, 
                      right: 0, 
                      bottom: 0, 
                      backgroundColor: 'rgba(0, 0, 0, 0.5)', 
                      zIndex: 999 
                    }}
                    onClick={() => {
                      setShowManageCodesDialog(false)
                      setEditingCodeKey(null)
                      setNewCodeInput('')
                    }}
                  />
                  <div className="library-upload-form" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 1000, maxWidth: '700px', width: '90%', maxHeight: '80vh', overflowY: 'auto' }}>
                    <div className="library-upload-header">
                      <h3 className="library-upload-title">Manage Access Codes</h3>
                      <button 
                        className="library-upload-close"
                        onClick={() => {
                          setShowManageCodesDialog(false)
                          setEditingCodeKey(null)
                          setNewCodeInput('')
                        }}
                        aria-label="Close dialog"
                      >
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z" fill="#666"/>
                        </svg>
                      </button>
                    </div>
                    <div className="library-upload-body">
                      <p style={{ marginBottom: '20px', color: '#666' }}>
                        Set or edit access codes for group-subject combinations. Students need these codes to access resources.
                      </p>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {(() => {
                          const combinations = new Set()
                          resources.forEach(resource => {
                            resource.groups.forEach(group => {
                              combinations.add(JSON.stringify({ group, subject: resource.subject }))
                            })
                          })
                          return Array.from(combinations)
                            .map(comb => JSON.parse(comb))
                            .sort((a, b) => {
                              if (a.group !== b.group) return a.group.localeCompare(b.group)
                              return a.subject.localeCompare(b.subject)
                            })
                            .map(comb => {
                              const key = `${comb.group}-${comb.subject}`
                              const currentCode = resourceAccessCodes[key] || ''
                              const isEditing = editingCodeKey === key
                              
                              return (
                                <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', background: '#f9f9f9', borderRadius: '8px' }}>
                                  <div style={{ flex: 1 }}>
                                    <strong>{comb.group} - {comb.subject}</strong>
                                  </div>
                                  {isEditing ? (
                                    <>
                                      <input
                                        type="text"
                                        className="library-form-input"
                                        value={newCodeInput}
                                        onChange={(e) => setNewCodeInput(e.target.value.toUpperCase())}
                                        placeholder="Enter code"
                                        style={{ width: '120px' }}
                                        autoFocus
                                      />
                                      <button
                                        className="library-upload-submit"
                                        onClick={() => {
                                          if (newCodeInput.trim()) {
                                            setResourceAccessCodes(prev => ({
                                              ...prev,
                                              [key]: newCodeInput.trim().toUpperCase()
                                            }))
                                            setEditingCodeKey(null)
                                            setNewCodeInput('')
                                            alert('Access code updated!')
                                          }
                                        }}
                                        style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}
                                      >
                                        Save
                                      </button>
                                      <button
                                        className="library-upload-cancel"
                                        onClick={() => {
                                          setEditingCodeKey(null)
                                          setNewCodeInput('')
                                        }}
                                        style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}
                                      >
                                        Cancel
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <div style={{ minWidth: '100px', padding: '0.5rem', background: 'white', borderRadius: '4px', textAlign: 'center', fontWeight: '500' }}>
                                        {currentCode || 'Not set'}
                                      </div>
                                      <button
                                        className="library-upload-submit"
                                        onClick={() => {
                                          setEditingCodeKey(key)
                                          setNewCodeInput(currentCode)
                                        }}
                                        style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}
                                      >
                                        {currentCode ? 'Edit' : 'Set Code'}
                                      </button>
                                    </>
                                  )}
                                </div>
                              )
                            })
                        })()}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* Manage Viewers Dialog - For Professors */}
              {showManageViewersDialog && userType === 'professor' && (
                <>
                  <div 
                    style={{ 
                      position: 'fixed', 
                      top: 0, 
                      left: 0, 
                      right: 0, 
                      bottom: 0, 
                      backgroundColor: 'rgba(0, 0, 0, 0.5)', 
                      zIndex: 999 
                    }}
                    onClick={() => setShowManageViewersDialog(false)}
                  />
                  <div className="library-upload-form" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 1000, maxWidth: '700px', width: '90%', maxHeight: '80vh', overflowY: 'auto' }}>
                    <div className="library-upload-header">
                      <h3 className="library-upload-title">Manage Join Requests</h3>
                      <button 
                        className="library-upload-close"
                        onClick={() => setShowManageViewersDialog(false)}
                        aria-label="Close dialog"
                      >
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z" fill="#666"/>
                        </svg>
                      </button>
                    </div>
                    <div className="library-upload-body">
                      {joinRequests.length === 0 ? (
                        <p style={{ textAlign: 'center', color: '#666', padding: '2rem' }}>
                          No join requests yet.
                        </p>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                          {joinRequests
                            .sort((a, b) => new Date(b.date) - new Date(a.date))
                            .map(request => {
                              // eslint-disable-next-line no-unused-vars
                              const accessKey = `${request.group}-${request.subject}`
                              return (
                                <div key={request.id} style={{ padding: '1rem', background: request.status === 'pending' ? '#fff3cd' : request.status === 'approved' ? '#d4edda' : '#f8d7da', borderRadius: '8px', border: `1px solid ${request.status === 'pending' ? '#ffc107' : request.status === 'approved' ? '#28a745' : '#dc3545'}` }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                                    <div>
                                      <strong>{request.studentName}</strong>
                                      <div style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.25rem' }}>
                                        {request.studentEmail}
                                      </div>
                                      <div style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.25rem' }}>
                                        Requested access to: <strong>{request.group} - {request.subject}</strong>
                                      </div>
                                      <div style={{ fontSize: '0.75rem', color: '#999', marginTop: '0.5rem' }}>
                                        {new Date(request.date).toLocaleString()}
                                      </div>
                                    </div>
                                    <span style={{ 
                                      padding: '0.25rem 0.75rem', 
                                      borderRadius: '12px', 
                                      fontSize: '0.75rem', 
                                      fontWeight: '500',
                                      background: request.status === 'pending' ? '#ffc107' : request.status === 'approved' ? '#28a745' : '#dc3545',
                                      color: 'white'
                                    }}>
                                      {request.status.charAt(0).toUpperCase() + request.status.slice(1)}
                                    </span>
                                  </div>
                                  {request.status === 'pending' && (
                                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
                                      <button
                                        className="library-upload-submit"
                                        onClick={() => {
                                          const accessKey = `${request.group}-${request.subject}`
                                          setJoinRequests(prev => prev.map(r => 
                                            r.id === request.id ? { ...r, status: 'approved' } : r
                                          ))
                                          // Grant access to the student
                                          setGrantedAccess(prev => new Set([...prev, accessKey]))
                                          alert(`Access granted to ${request.studentName}`)
                                        }}
                                        style={{ padding: '0.5rem 1rem', fontSize: '0.9rem', background: '#28a745' }}
                                      >
                                        Approve
                                      </button>
                                      <button
                                        className="library-upload-cancel"
                                        onClick={() => {
                                          setJoinRequests(prev => prev.map(r => 
                                            r.id === request.id ? { ...r, status: 'rejected' } : r
                                          ))
                                          alert(`Request rejected`)
                                        }}
                                        style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}
                                      >
                                        Reject
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )
                            })}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </main>
          </div>
        ) : activeNav === 'profile' ? (
          <div className="profile-container">
            {viewingUserId && (
              <button 
                className="profile-back-button"
                onClick={() => {
                  setViewingUserId(null)
                }}
                aria-label="Back to your profile"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path d="M19 12H5M12 19L5 12L12 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                Back to your profile
              </button>
            )}
            <div className="profile-header-section">
              <div className="profile-cover">
                <div className="profile-cover-overlay"></div>
              </div>
              <div className="profile-info-section">
                <div className="profile-header-content-wrapper">
                <div className="profile-avatar-large">
                  <img src={displayedUser.avatar} alt="Profile" className="profile-avatar-img-large" />
                </div>
                <div className="profile-details">
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '3rem', marginBottom: '0.5rem', marginTop: '0.75rem' }}>
                      <h1 className="profile-name-large" style={{ margin: 0 }}>{displayedUser.name} {displayedUser.surname}</h1>
                      <div className="profile-stats" style={{ margin: 0, marginLeft: '100px' }}>
                    <div className="profile-stat-item">
                      <span className="profile-stat-number">{displayedUser.postsCount}</span>
                      <span className="profile-stat-label">Posts</span>
                    </div>
                    {!viewingUserId && (
                      <>
                        <div 
                          className="profile-stat-item profile-stat-clickable" 
                          onClick={() => setShowFollowersModal(true)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              setShowFollowersModal(true)
                            }
                          }}
                        >
                          <span className="profile-stat-number">{displayedUser.followers}</span>
                          <span className="profile-stat-label">Followers</span>
                        </div>
                        <div 
                          className="profile-stat-item profile-stat-clickable" 
                          onClick={() => setShowFollowingModal(true)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              setShowFollowingModal(true)
                            }
                          }}
                        >
                          <span className="profile-stat-number">{displayedUser.following}</span>
                          <span className="profile-stat-label">Following</span>
                        </div>
                      </>
                    )}
                    {viewingUserId && (
                      <>
                        <div className="profile-stat-item">
                          <span className="profile-stat-number">{displayedUser.followers}</span>
                          <span className="profile-stat-label">Followers</span>
                        </div>
                        <div className="profile-stat-item">
                          <span className="profile-stat-number">{displayedUser.following}</span>
                          <span className="profile-stat-label">Following</span>
                        </div>
                      </>
                    )}
                      </div>
                    </div>
                    <p className="profile-id-large" style={{ marginTop: '0.25rem' }}>{displayedUser.groupId}</p>
                    {displayedUser.info && <p className="profile-info-text-large" style={{ marginTop: '0.25rem', marginBottom: '1rem' }}>{displayedUser.info}</p>}
                  </div>
                </div>
              </div>
            </div>
            <div className="profile-content">
              <aside className="profile-sidebar">
                <div className="profile-sidebar-card">
                  <h3 className="profile-sidebar-title">About</h3>
                  <div className="profile-about-item">
                    <span className="profile-about-label">Email:</span>
                    <span className="profile-about-value">{displayedUser.email}</span>
                  </div>
                  {displayedUser.phone && (
                    <div className="profile-about-item">
                      <span className="profile-about-label">Phone:</span>
                      <span className="profile-about-value">{displayedUser.phoneCountryCode} {displayedUser.phone}</span>
                    </div>
                  )}
                  <div className="profile-about-item">
                    <span className="profile-about-label">
                      {(!viewingUserId && userType === 'professor') || (viewingUserId && (() => {
                        const viewedUser = [...followersList, ...followingList].find(u => u.id === viewingUserId)
                        return viewedUser && (viewedUser.groupId === 'Faculty' || viewedUser.groupId === 'Computer Science' || viewedUser.groupId === 'Administration' || viewedUser.avatar === '/professor.png')
                      })()) ? 'Department:' : 'Group:'}
                    </span>
                    <span className="profile-about-value">
                      {(!viewingUserId && userType === 'professor') || (viewingUserId && (() => {
                        const viewedUser = [...followersList, ...followingList].find(u => u.id === viewingUserId)
                        return viewedUser && (viewedUser.groupId === 'Faculty' || viewedUser.groupId === 'Computer Science' || viewedUser.groupId === 'Administration' || viewedUser.avatar === '/professor.png')
                      })())
                        ? 'Computer Science'
                        : displayedUser.groupId}
                    </span>
                  </div>
                  <div className="profile-about-item">
                    {displayedUser.info && (
                      <div className="profile-about-item">
                        <span className="profile-about-label">Info:</span>
                        <span className="profile-about-value">{displayedUser.info}</span>
                      </div>
                    )}
                  </div>
                </div>
              </aside>
              <main className="profile-posts-section">
                <div className="profile-posts-header">
                  <div className="profile-tabs">
                    <button 
                      className={`profile-tab ${profileTab === 'posts' ? 'active' : ''}`}
                      onClick={() => setProfileTab('posts')}
                    >
                      Posts
                    </button>
                    <button 
                      className={`profile-tab ${profileTab === 'activity' ? 'active' : ''}`}
                      onClick={() => setProfileTab('activity')}
                    >
                      My activity
                    </button>
                    <button 
                      className={`profile-tab ${profileTab === 'saved' ? 'active' : ''}`}
                      onClick={() => setProfileTab('saved')}
                    >
                      Saved Posts
                    </button>
                  </div>
                </div>
                <div className="profile-posts-list">
                  {profileTab === 'posts' ? (
                    displayedUser.posts && displayedUser.posts.length > 0 ? (
                    displayedUser.posts.map(post => (
                      <div key={post.id} className="profile-post-card">
                        <div className="profile-post-header">
                          <img src={displayedUser.avatar} alt="Profile" className="profile-post-avatar" />
                          <div className="profile-post-author">
                            <span className="profile-post-name">{displayedUser.name} {displayedUser.surname}</span>
                            <span className="profile-post-time">{post.time}</span>
                          </div>
                          <div style={{ position: 'relative', marginLeft: 'auto' }}>
                            <button 
                              className="post-menu" 
                              aria-label="More options"
                              onClick={(e) => {
                                e.stopPropagation()
                                setOpenPostMenu(openPostMenu === post.id ? null : post.id)
                              }}
                            >
                              <img src="/menu-dots.svg" alt="More options" width="24" height="24" />
                            </button>
                            {openPostMenu === post.id && (
                              <>
                                <div 
                                  style={{ 
                                    position: 'fixed', 
                                    top: 0, 
                                    left: 0, 
                                    right: 0, 
                                    bottom: 0, 
                                    zIndex: 998 
                                  }}
                                  onClick={() => setOpenPostMenu(null)}
                                />
                                <div className="post-menu-dropdown" style={{ position: 'absolute', top: '100%', right: 0, zIndex: 999 }}>
                                  <button 
                                    className="post-menu-item"
                                    onClick={() => {
                                      const newSavedPosts = new Set(savedPosts)
                                      if (savedPosts.has(post.id)) {
                                        newSavedPosts.delete(post.id)
                                        alert('Post removed from saved posts')
                                      } else {
                                        newSavedPosts.add(post.id)
                                        alert('Post saved!')
                                      }
                                      setSavedPosts(newSavedPosts)
                                      setOpenPostMenu(null)
                                    }}
                                  >
                                    <img src="/save.svg" alt="Save" width="20" height="20" />
                                    {savedPosts.has(post.id) ? 'Unsave post' : 'Save post'}
                                  </button>
                                  <button 
                                    className="post-menu-item"
                                    onClick={() => {
                                      navigator.clipboard.writeText(window.location.href)
                                      alert('Post link copied to clipboard!')
                                      setOpenPostMenu(null)
                                    }}
                                  >
                                    <img src="/copy.svg" alt="Copy" width="20" height="20" />
                                    Copy link
                                  </button>
                                  {displayedUser.name === accountData.name && displayedUser.surname === accountData.surname && (
                                    <button 
                                      className="post-menu-item"
                                      onClick={() => {
                                        if (window.confirm('Are you sure you want to delete this post?')) {
                                          setUserPosts(userPosts.filter(p => p.id !== post.id))
                                          setProfilePosts(profilePosts - 1)
                                          alert('Post deleted!')
                                        }
                                        setOpenPostMenu(null)
                                      }}
                                    >
                                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                        <path d="M6 19C6 20.1 6.9 21 8 21H16C17.1 21 18 20.1 18 19V7H6V19ZM19 4H15.5L14.5 3H9.5L8.5 4H5V6H19V4Z" stroke="currentColor" strokeWidth="2" fill="none"/>
                                      </svg>
                                      Delete post
                                    </button>
                                  )}
                                  <button 
                                    className="post-menu-item"
                                    onClick={() => {
                                      alert('Post reported. Thank you for keeping our community safe!')
                                      setOpenPostMenu(null)
                                    }}
                                  >
                                    <img src="/report.svg" alt="Report" width="20" height="20" />
                                    Report post
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="profile-post-content">
                          <p>{post.text}</p>
                        </div>
                        <div className="profile-post-actions">
                          {[['hands-clapping', 'Like', post.likes, likedUserPosts.has(post.id)], ['comment-alt', 'Comment', post.comments, openComments.has(post.id)], ['paper-plane-top', 'Share', null, showShareDialog === post.id]].map(([icon, alt, count, isActive]) => {
                            const isLiked = icon === 'hands-clapping' && likedUserPosts.has(post.id)
                            return (
                              <button 
                                key={icon}
                                className={`profile-post-action-btn ${isActive ? (icon === 'comment-alt' ? 'profile-post-action-comment-active' : icon === 'paper-plane-top' ? 'profile-post-action-share-active' : 'profile-post-action-liked') : ''}`}
                                aria-label={`${alt}${count ? ` (${count})` : ''}`}
                                onClick={() => {
                                  const currentTime = Date.now()
                                  if (icon === 'hands-clapping') {
                                    const newLikedUserPosts = new Set(likedUserPosts)
                                    if (isLiked) {
                                      newLikedUserPosts.delete(post.id)
                                      setUserPosts(userPosts.map(p => p.id === post.id ? { ...p, likes: p.likes - 1 } : p))
                                    } else {
                                      newLikedUserPosts.add(post.id)
                                      setUserPosts(userPosts.map(p => p.id === post.id ? { ...p, likes: p.likes + 1 } : p))
                                      // Update interaction timestamp when liking
                                      setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                    }
                                    setLikedUserPosts(newLikedUserPosts)
                                  } else if (icon === 'comment-alt') {
                                    const newOpenComments = new Set(openComments)
                                    if (openComments.has(post.id)) {
                                      newOpenComments.delete(post.id)
                                    } else {
                                      newOpenComments.add(post.id)
                                      // Update interaction timestamp when opening comments
                                      setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                    }
                                    setOpenComments(newOpenComments)
                                  } else if (icon === 'paper-plane-top') {
                                    setShowShareDialog(post.id)
                                    // Update interaction timestamp when sharing
                                    setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                  }
                                }}
                              >
                                <img src={`/${icon}.svg`} alt={alt} width="20" height="20" />
                                {count !== null && <span>{count}</span>}
                              </button>
                            )
                          })}
                        </div>

                        {/* Comments Section */}
                        {openComments.has(post.id) && (
                          <div className="post-comments-section">
                            <div className="comments-list">
                              {post.commentsList && post.commentsList.length > 0 ? (
                                post.commentsList.map(comment => (
                                  <div key={comment.id} className="comment-item">
                                    <div className="comment-author-avatar">
                                      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                                        <circle cx="16" cy="16" r="16" fill="#E0E0E0"/>
                                        <path d="M16 10C14.34 10 13 11.34 13 13C13 14.66 14.34 16 16 16C17.66 16 19 14.66 19 13C19 11.34 17.66 10 16 10ZM16 18C13.67 18 10 19.17 10 21.33V22H22V21.33C22 19.17 18.33 18 16 18Z" fill="#999"/>
                                      </svg>
                                    </div>
                                    <div className="comment-content">
                                      <div className="comment-header">
                                        <strong className="comment-author">{comment.author}</strong>
                                        <span className="comment-time">{comment.time}</span>
                                      </div>
                                      <p className="comment-text">{comment.text}</p>
                                    </div>
                                  </div>
                                ))
                              ) : (
                                <p style={{ padding: '1rem', textAlign: 'center', color: '#999' }}>No comments yet. Be the first to comment!</p>
                              )}
                            </div>
                            <div className="comment-input-section">
                              <input
                                type="text"
                                className="comment-input"
                                placeholder="Write a comment..."
                                value={commentInputs[post.id] || ''}
                                onChange={(e) => setCommentInputs(prev => ({ ...prev, [post.id]: e.target.value }))}
                                onKeyPress={(e) => {
                                  if (e.key === 'Enter' && commentInputs[post.id]?.trim()) {
                                    const currentTime = Date.now()
                                    const newComment = {
                                      id: Date.now(),
                                      author: `${accountData.name} ${accountData.surname}`,
                                      text: commentInputs[post.id].trim(),
                                      time: 'Just now'
                                    }
                                    // Track that user commented on this post
                                    const newCommentedPosts = new Set(commentedPosts)
                                    newCommentedPosts.add(post.id)
                                    setCommentedPosts(newCommentedPosts)
                                    // Update interaction timestamp when commenting
                                    setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                    
                                    setUserPosts(userPosts.map(p => 
                                      p.id === post.id 
                                        ? { ...p, commentsList: [...(p.commentsList || []), newComment], comments: (p.comments || 0) + 1 }
                                        : p
                                    ))
                                    setCommentInputs(prev => ({ ...prev, [post.id]: '' }))
                                  }
                                }}
                              />
                              <button
                                className="comment-send-btn"
                                onClick={() => {
                                  if (commentInputs[post.id]?.trim()) {
                                    const currentTime = Date.now()
                                    const newComment = {
                                      id: Date.now(),
                                      author: `${accountData.name} ${accountData.surname}`,
                                      text: commentInputs[post.id].trim(),
                                      time: 'Just now'
                                    }
                                    // Track that user commented on this post
                                    const newCommentedPosts = new Set(commentedPosts)
                                    newCommentedPosts.add(post.id)
                                    setCommentedPosts(newCommentedPosts)
                                    // Update interaction timestamp when commenting
                                    setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                    
                                    setUserPosts(userPosts.map(p => 
                                      p.id === post.id 
                                        ? { ...p, commentsList: [...(p.commentsList || []), newComment], comments: (p.comments || 0) + 1 }
                                        : p
                                    ))
                                    setCommentInputs(prev => ({ ...prev, [post.id]: '' }))
                                  }
                                }}
                                disabled={!commentInputs[post.id]?.trim()}
                              >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                  <path d="M2.01 21L23 12L2.01 3L2 10L17 12L2 14L2.01 21Z" fill="currentColor"/>
                                </svg>
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Share Dialog */}
                        {showShareDialog === post.id && (
                          <>
                            <div 
                              style={{ 
                                position: 'fixed', 
                                top: 0, 
                                left: 0, 
                                right: 0, 
                                bottom: 0, 
                                backgroundColor: 'rgba(0, 0, 0, 0.5)', 
                                zIndex: 999 
                              }}
                              onClick={() => setShowShareDialog(null)}
                            />
                            <div className="share-dialog" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 1000 }}>
                              <div className="share-dialog-header">
                                <h3>Share Post</h3>
                                <button 
                                  onClick={() => setShowShareDialog(null)}
                                  aria-label="Close"
                                >
                                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                                    <path d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z" fill="#666"/>
                                  </svg>
                                </button>
                              </div>
                              <div className="share-dialog-body">
                                <p>Share this post via:</p>
                                <div className="share-options">
                                  <button 
                                    className="share-option-btn"
                                    onClick={() => {
                                      navigator.clipboard.writeText(window.location.href)
                                      alert('Link copied to clipboard!')
                                      setShowShareDialog(null)
                                    }}
                                  >
                                    <img src="/copy.svg" alt="Copy" width="24" height="24" />
                                    Copy Link
                                  </button>
                                  <button 
                                    className="share-option-btn"
                                    onClick={() => {
                                      const authorName = displayedUser ? `${displayedUser.name} ${displayedUser.surname}` : `${accountData.name} ${accountData.surname}`
                                      const text = `${authorName}: ${post.text}\n${window.location.href}`
                                      navigator.clipboard.writeText(text)
                                      alert('Post text copied to clipboard!')
                                      setShowShareDialog(null)
                                    }}
                                  >
                                    <img src="/copy.svg" alt="Copy" width="24" height="24" />
                                    Share via Message
                                  </button>
                                </div>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="profile-posts-empty">
                      <p>No posts yet.</p>
                    </div>
                    )
                  ) : profileTab === 'activity' ? (
                    (() => {
                      // Get activity posts - posts from main feed and user's own posts that user liked or commented on
                      const feedActivityPosts = posts.filter(post => 
                        likedPosts.has(post.id) || commentedPosts.has(post.id)
                      )
                      const userActivityPosts = userPosts.filter(post => 
                        likedUserPosts.has(post.id) || commentedPosts.has(post.id)
                      )
                      const activityPosts = [...feedActivityPosts, ...userActivityPosts]
                        .map(post => ({
                          ...post,
                          interactionTimestamp: postInteractionTimestamps[post.id] || 0
                        }))
                        .sort((a, b) => b.interactionTimestamp - a.interactionTimestamp) // Sort by most recent interaction first
                      
                      return activityPosts.length > 0 ? (
                        activityPosts.map(post => {
                          const isUserPost = userPosts.some(p => p.id === post.id)
                          const postAuthor = isUserPost ? `${displayedUser?.name || accountData.name} ${displayedUser?.surname || accountData.surname}` : post.author
                          const postAvatar = isUserPost ? (displayedUser?.avatar || profilePhoto) : post.authorAvatar
                          const isLiked = isUserPost ? likedUserPosts.has(post.id) : likedPosts.has(post.id)
                          const isCommented = commentedPosts.has(post.id)
                          
                          return (
                          <div key={post.id} className="profile-post-card">
                            <div className="profile-post-header">
                              {isUserPost ? (
                                <img src={postAvatar} alt="Profile" className="profile-post-avatar" />
                              ) : (
                                <div 
                                  className="profile-post-avatar" 
                                  style={{ 
                                    backgroundColor: postAvatar, 
                                    width: '40px', 
                                    height: '40px', 
                                    borderRadius: '50%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: 'white',
                                    fontWeight: 'bold',
                                    fontSize: '16px'
                                  }}
                                >
                                  {postAuthor.charAt(0)}
                    </div>
                  )}
                              <div className="profile-post-author">
                                <span className="profile-post-name">{postAuthor}</span>
                                <span className="profile-post-time">{post.time}</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: 'auto' }}>
                              {isLiked && (
                                  <span className="activity-badge" style={{ fontSize: '0.75rem', color: '#00357A', fontWeight: 600 }}>
                                  Liked
                                </span>
                              )}
                              {isCommented && !isLiked && (
                                  <span className="activity-badge" style={{ fontSize: '0.75rem', color: '#00357A', fontWeight: 600 }}>
                                  Commented
                                </span>
                              )}
                                <div style={{ position: 'relative', marginLeft: 'auto' }}>
                                  <button 
                                    className="post-menu" 
                                    aria-label="More options"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setOpenPostMenu(openPostMenu === post.id ? null : post.id)
                                    }}
                                  >
                                    <img src="/menu-dots.svg" alt="More options" width="24" height="24" />
                                  </button>
                                  {openPostMenu === post.id && (
                                    <>
                                      <div 
                                        style={{ 
                                          position: 'fixed', 
                                          top: 0, 
                                          left: 0, 
                                          right: 0, 
                                          bottom: 0, 
                                          zIndex: 998 
                                        }}
                                        onClick={() => setOpenPostMenu(null)}
                                      />
                                      <div className="post-menu-dropdown" style={{ position: 'absolute', top: '100%', right: 0, zIndex: 999 }}>
                                        <button 
                                          className="post-menu-item"
                                          onClick={() => {
                                            const newSavedPosts = new Set(savedPosts)
                                            if (savedPosts.has(post.id)) {
                                              newSavedPosts.delete(post.id)
                                              alert('Post removed from saved posts')
                                            } else {
                                              newSavedPosts.add(post.id)
                                              alert('Post saved!')
                                            }
                                            setSavedPosts(newSavedPosts)
                                            setOpenPostMenu(null)
                                          }}
                                        >
                                          <img src="/save.svg" alt="Save" width="20" height="20" />
                                          {savedPosts.has(post.id) ? 'Unsave post' : 'Save post'}
                                        </button>
                                        <button 
                                          className="post-menu-item"
                                          onClick={() => {
                                            navigator.clipboard.writeText(window.location.href)
                                            alert('Post link copied to clipboard!')
                                            setOpenPostMenu(null)
                                          }}
                                        >
                                          <img src="/copy.svg" alt="Copy" width="20" height="20" />
                                          Copy link
                                        </button>
                                        {isUserPost && displayedUser && displayedUser.name === accountData.name && displayedUser.surname === accountData.surname && (
                                          <button 
                                            className="post-menu-item"
                                            onClick={() => {
                                              if (window.confirm('Are you sure you want to delete this post?')) {
                                                setUserPosts(userPosts.filter(p => p.id !== post.id))
                                                setProfilePosts(profilePosts - 1)
                                                alert('Post deleted!')
                                              }
                                              setOpenPostMenu(null)
                                            }}
                                          >
                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                              <path d="M6 19C6 20.1 6.9 21 8 21H16C17.1 21 18 20.1 18 19V7H6V19ZM19 4H15.5L14.5 3H9.5L8.5 4H5V6H19V4Z" stroke="currentColor" strokeWidth="2" fill="none"/>
                                            </svg>
                                            Delete post
                                          </button>
                                        )}
                                        <button 
                                          className="post-menu-item"
                                          onClick={() => {
                                            alert('Post reported. Thank you for keeping our community safe!')
                                            setOpenPostMenu(null)
                                          }}
                                        >
                                          <img src="/report.svg" alt="Report" width="20" height="20" />
                                          Report post
                                        </button>
                                      </div>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="profile-post-content">
                              {post.text && <p>{post.text}</p>}
                              {post.image && (
                                <img src={post.image} alt="Post" style={{ width: '100%', borderRadius: '8px', marginTop: '0.5rem' }} />
                              )}
                            </div>
                            <div className="profile-post-actions">
                              {[['hands-clapping', 'Like', post.likes, isUserPost ? likedUserPosts.has(post.id) : likedPosts.has(post.id)], ['comment-alt', 'Comment', post.comments, commentedPosts.has(post.id) || openComments.has(post.id)], ['paper-plane-top', 'Share', null, showShareDialog === post.id]].map(([icon, alt, count, isActive]) => {
                                const isLiked = icon === 'hands-clapping' && (isUserPost ? likedUserPosts.has(post.id) : likedPosts.has(post.id))
                                return (
                                  <button 
                                    key={icon}
                                    className={`profile-post-action-btn ${isActive ? (icon === 'comment-alt' ? 'profile-post-action-comment-active' : icon === 'paper-plane-top' ? 'profile-post-action-share-active' : 'profile-post-action-liked') : ''}`}
                                    aria-label={`${alt}${count ? ` (${count})` : ''}`}
                                    onClick={() => {
                                      const currentTime = Date.now()
                                      if (icon === 'hands-clapping') {
                                        if (isUserPost) {
                                          const newLikedUserPosts = new Set(likedUserPosts)
                                          if (isLiked) {
                                            newLikedUserPosts.delete(post.id)
                                            setUserPosts(userPosts.map(p => p.id === post.id ? { ...p, likes: p.likes - 1 } : p))
                                          } else {
                                            newLikedUserPosts.add(post.id)
                                            setUserPosts(userPosts.map(p => p.id === post.id ? { ...p, likes: p.likes + 1 } : p))
                                            // Update interaction timestamp when liking
                                            setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                          }
                                          setLikedUserPosts(newLikedUserPosts)
                                        } else {
                                          const newLikedPosts = new Set(likedPosts)
                                          if (isLiked) {
                                            newLikedPosts.delete(post.id)
                                            setPosts(posts.map(p => p.id === post.id ? { ...p, likes: p.likes - 1 } : p))
                                          } else {
                                            newLikedPosts.add(post.id)
                                            setPosts(posts.map(p => p.id === post.id ? { ...p, likes: p.likes + 1 } : p))
                                            // Update interaction timestamp when liking
                                            setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                          }
                                          setLikedPosts(newLikedPosts)
                                        }
                                      } else if (icon === 'comment-alt') {
                                        const newOpenComments = new Set(openComments)
                                        if (openComments.has(post.id)) {
                                          newOpenComments.delete(post.id)
                                        } else {
                                          newOpenComments.add(post.id)
                                          // Update interaction timestamp when opening comments
                                          setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                        }
                                        setOpenComments(newOpenComments)
                                      } else if (icon === 'paper-plane-top') {
                                        setShowShareDialog(post.id)
                                        // Update interaction timestamp when sharing
                                        setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                      }
                                    }}
                                  >
                                    <img src={`/${icon}.svg`} alt={alt} width="20" height="20" />
                                    {count !== null && <span>{count}</span>}
                                  </button>
                                )
                              })}
                            </div>

                            {/* Comments Section */}
                            {openComments.has(post.id) && (
                              <div className="post-comments-section">
                                <div className="comments-list">
                                  {post.commentsList && post.commentsList.length > 0 ? (
                                    post.commentsList.map(comment => (
                                      <div key={comment.id} className="comment-item">
                                        <div className="comment-author-avatar">
                                          <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                                            <circle cx="16" cy="16" r="16" fill="#E0E0E0"/>
                                            <path d="M16 10C14.34 10 13 11.34 13 13C13 14.66 14.34 16 16 16C17.66 16 19 14.66 19 13C19 11.34 17.66 10 16 10ZM16 18C13.67 18 10 19.17 10 21.33V22H22V21.33C22 19.17 18.33 18 16 18Z" fill="#999"/>
                                          </svg>
                                        </div>
                                        <div className="comment-content">
                                          <div className="comment-header">
                                            <strong className="comment-author">{comment.author}</strong>
                                            <span className="comment-time">{comment.time}</span>
                                          </div>
                                          <p className="comment-text">{comment.text}</p>
                                        </div>
                                      </div>
                                    ))
                                  ) : (
                                    <p style={{ padding: '1rem', textAlign: 'center', color: '#999' }}>No comments yet. Be the first to comment!</p>
                                  )}
                                </div>
                                <div className="comment-input-section">
                                  <input
                                    type="text"
                                    className="comment-input"
                                    placeholder="Write a comment..."
                                    value={commentInputs[post.id] || ''}
                                    onChange={(e) => setCommentInputs(prev => ({ ...prev, [post.id]: e.target.value }))}
                                    onKeyPress={(e) => {
                                      if (e.key === 'Enter' && commentInputs[post.id]?.trim()) {
                                        const currentTime = Date.now()
                                        const newComment = {
                                          id: Date.now(),
                                          author: `${accountData.name} ${accountData.surname}`,
                                          text: commentInputs[post.id].trim(),
                                          time: 'Just now'
                                        }
                                        // Track that user commented on this post
                                        const newCommentedPosts = new Set(commentedPosts)
                                        newCommentedPosts.add(post.id)
                                        setCommentedPosts(newCommentedPosts)
                                        // Update interaction timestamp when commenting
                                        setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                        
                                        if (isUserPost) {
                                          setUserPosts(userPosts.map(p => 
                                            p.id === post.id 
                                              ? { ...p, commentsList: [...(p.commentsList || []), newComment], comments: (p.comments || 0) + 1 }
                                              : p
                                          ))
                                        } else {
                                          setPosts(posts.map(p => 
                                            p.id === post.id 
                                              ? { ...p, commentsList: [...(p.commentsList || []), newComment], comments: (p.comments || 0) + 1 }
                                              : p
                                          ))
                                        }
                                        setCommentInputs(prev => ({ ...prev, [post.id]: '' }))
                                      }
                                    }}
                                  />
                                  <button
                                    className="comment-send-btn"
                                    onClick={() => {
                                      if (commentInputs[post.id]?.trim()) {
                                        const currentTime = Date.now()
                                        const newComment = {
                                          id: Date.now(),
                                          author: `${accountData.name} ${accountData.surname}`,
                                          text: commentInputs[post.id].trim(),
                                          time: 'Just now'
                                        }
                                        // Track that user commented on this post
                                        const newCommentedPosts = new Set(commentedPosts)
                                        newCommentedPosts.add(post.id)
                                        setCommentedPosts(newCommentedPosts)
                                        // Update interaction timestamp when commenting
                                        setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                        
                                        if (isUserPost) {
                                          setUserPosts(userPosts.map(p => 
                                            p.id === post.id 
                                              ? { ...p, commentsList: [...(p.commentsList || []), newComment], comments: (p.comments || 0) + 1 }
                                              : p
                                          ))
                                        } else {
                                          setPosts(posts.map(p => 
                                            p.id === post.id 
                                              ? { ...p, commentsList: [...(p.commentsList || []), newComment], comments: (p.comments || 0) + 1 }
                                              : p
                                          ))
                                        }
                                        setCommentInputs(prev => ({ ...prev, [post.id]: '' }))
                                      }
                                    }}
                                    disabled={!commentInputs[post.id]?.trim()}
                                  >
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                      <path d="M2.01 21L23 12L2.01 3L2 10L17 12L2 14L2.01 21Z" fill="currentColor"/>
                                    </svg>
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Share Dialog */}
                            {showShareDialog === post.id && (
                              <>
                                <div 
                                  style={{ 
                                    position: 'fixed', 
                                    top: 0, 
                                    left: 0, 
                                    right: 0, 
                                    bottom: 0, 
                                    backgroundColor: 'rgba(0, 0, 0, 0.5)', 
                                    zIndex: 999 
                                  }}
                                  onClick={() => setShowShareDialog(null)}
                                />
                                <div className="share-dialog" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 1000 }}>
                                  <div className="share-dialog-header">
                                    <h3>Share Post</h3>
                                    <button 
                                      onClick={() => setShowShareDialog(null)}
                                      aria-label="Close"
                                    >
                                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                                        <path d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z" fill="#666"/>
                                      </svg>
                                    </button>
                                  </div>
                                  <div className="share-dialog-body">
                                    <p>Share this post via:</p>
                                    <div className="share-options">
                                      <button 
                                        className="share-option-btn"
                                        onClick={() => {
                                          navigator.clipboard.writeText(window.location.href)
                                          alert('Link copied to clipboard!')
                                          setShowShareDialog(null)
                                        }}
                                      >
                                        <img src="/copy.svg" alt="Copy" width="24" height="24" />
                                        Copy Link
                                      </button>
                                      <button 
                                        className="share-option-btn"
                                        onClick={() => {
                                          const text = `${postAuthor}: ${post.text || post.content || ''}\n${window.location.href}`
                                          navigator.clipboard.writeText(text)
                                          alert('Post text copied to clipboard!')
                                          setShowShareDialog(null)
                                        }}
                                      >
                                        <img src="/copy.svg" alt="Copy" width="24" height="24" />
                                        Share via Message
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                        )
                      })
                      ) : (
                        <div className="profile-posts-empty">
                          <p>No activity yet. Like or comment on posts to see them here.</p>
                        </div>
                      )
                    })()
                  ) : profileTab === 'saved' ? (
                    (() => {
                      // Get saved posts - combine posts from main feed and user posts, removing duplicates
                      const allPostsMap = new Map()
                      posts.forEach(post => allPostsMap.set(post.id, post))
                      userPosts.forEach(post => allPostsMap.set(post.id, post))
                      const allPosts = Array.from(allPostsMap.values())
                      const savedPostsList = allPosts.filter(post => savedPosts.has(post.id))
                      
                      return savedPostsList.length > 0 ? (
                        savedPostsList.map(post => {
                          const isUserPost = userPosts.some(p => p.id === post.id)
                          const postAuthor = isUserPost ? `${displayedUser?.name || accountData.name} ${displayedUser?.surname || accountData.surname}` : post.author
                          const postAvatar = isUserPost ? (displayedUser?.avatar || profilePhoto) : post.authorAvatar
                          
                          return (
                            <div key={post.id} className="profile-post-card">
                              <div className="profile-post-header">
                                {isUserPost ? (
                                  <img src={postAvatar} alt="Profile" className="profile-post-avatar" />
                                ) : (
                                  <div 
                                    className="profile-post-avatar" 
                                    style={{ 
                                      backgroundColor: postAvatar, 
                                      width: '40px', 
                                      height: '40px', 
                                      borderRadius: '50%',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      color: 'white',
                                      fontWeight: 'bold',
                                      fontSize: '16px'
                                    }}
                                  >
                                    {postAuthor.charAt(0)}
                                  </div>
                                )}
                                <div className="profile-post-author">
                                  <span className="profile-post-name">{postAuthor}</span>
                                  <span className="profile-post-time">{post.time}</span>
                                </div>
                                <div style={{ position: 'relative', marginLeft: 'auto' }}>
                                  <button 
                                    className="post-menu" 
                                    aria-label="More options"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setOpenPostMenu(openPostMenu === post.id ? null : post.id)
                                    }}
                                  >
                                    <img src="/menu-dots.svg" alt="More options" width="24" height="24" />
                                  </button>
                                  {openPostMenu === post.id && (
                                    <>
                                      <div 
                                        style={{ 
                                          position: 'fixed', 
                                          top: 0, 
                                          left: 0, 
                                          right: 0, 
                                          bottom: 0, 
                                          zIndex: 998 
                                        }}
                                        onClick={() => setOpenPostMenu(null)}
                                      />
                                      <div className="post-menu-dropdown" style={{ position: 'absolute', top: '100%', right: 0, zIndex: 999 }}>
                                        <button 
                                          className="post-menu-item"
                                          onClick={() => {
                                            const newSavedPosts = new Set(savedPosts)
                                            if (savedPosts.has(post.id)) {
                                              newSavedPosts.delete(post.id)
                                              alert('Post removed from saved posts')
                                            } else {
                                              newSavedPosts.add(post.id)
                                              alert('Post saved!')
                                            }
                                            setSavedPosts(newSavedPosts)
                                            setOpenPostMenu(null)
                                          }}
                                        >
                                          <img src="/save.svg" alt="Save" width="20" height="20" />
                                          {savedPosts.has(post.id) ? 'Unsave post' : 'Save post'}
                                        </button>
                                        <button 
                                          className="post-menu-item"
                                          onClick={() => {
                                            navigator.clipboard.writeText(window.location.href)
                                            alert('Post link copied to clipboard!')
                                            setOpenPostMenu(null)
                                          }}
                                        >
                                          <img src="/copy.svg" alt="Copy" width="20" height="20" />
                                          Copy link
                                        </button>
                                        {isUserPost && displayedUser && displayedUser.name === accountData.name && displayedUser.surname === accountData.surname && (
                                          <button 
                                            className="post-menu-item"
                                            onClick={() => {
                                              if (window.confirm('Are you sure you want to delete this post?')) {
                                                setUserPosts(userPosts.filter(p => p.id !== post.id))
                                                setProfilePosts(profilePosts - 1)
                                                alert('Post deleted!')
                                              }
                                              setOpenPostMenu(null)
                                            }}
                                          >
                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                              <path d="M6 19C6 20.1 6.9 21 8 21H16C17.1 21 18 20.1 18 19V7H6V19ZM19 4H15.5L14.5 3H9.5L8.5 4H5V6H19V4Z" stroke="currentColor" strokeWidth="2" fill="none"/>
                                            </svg>
                                            Delete post
                                          </button>
                                        )}
                                        <button 
                                          className="post-menu-item"
                                          onClick={() => {
                                            alert('Post reported. Thank you for keeping our community safe!')
                                            setOpenPostMenu(null)
                                          }}
                                        >
                                          <img src="/report.svg" alt="Report" width="20" height="20" />
                                          Report post
                                        </button>
                                      </div>
                                    </>
                                  )}
                                </div>
                              </div>
                              {/* ============================================
                                  PART 4: DASHBOARD - MESSAGES, HOME FEED & OTHER PAGES
                                  Student: [Student Name]
                                  App.jsx Lines: 7801-10400
                                  App.css Lines: 5488-7317
                                  ============================================ */}
                              <div className="profile-post-content">
                                {post.text && <p>{post.text}</p>}
                                {post.image && (
                                  <img src={post.image} alt="Post" style={{ width: '100%', borderRadius: '8px', marginTop: '0.5rem' }} />
                                )}
                              </div>
                              <div className="profile-post-actions">
                                {/* ============================================
                                    STUDENT 4: LINES 7851-10463
                                    App.jsx: Lines 7851-10463 (2,613 lines)
                                    App.css: Lines 5515-7350 (1,836 lines)
                                    Includes: Profile (continuation), Messages, Home Feed, Calls, Other Pages
                                    ============================================ */}
                                {[['hands-clapping', 'Like', post.likes, likedPosts.has(post.id) || likedUserPosts.has(post.id)], ['comment-alt', 'Comment', post.comments, openComments.has(post.id)], ['paper-plane-top', 'Share', null, showShareDialog === post.id]].map(([icon, alt, count, isActive]) => {
                                  const isLiked = icon === 'hands-clapping' && (likedPosts.has(post.id) || likedUserPosts.has(post.id))
                                  return (
                                    <button 
                                      key={icon}
                                      className={`profile-post-action-btn ${isActive ? (icon === 'comment-alt' ? 'profile-post-action-comment-active' : icon === 'paper-plane-top' ? 'profile-post-action-share-active' : 'profile-post-action-liked') : ''}`}
                                      aria-label={`${alt}${count ? ` (${count})` : ''}`}
                                      onClick={() => {
                                        const currentTime = Date.now()
                                        if (icon === 'hands-clapping') {
                                          if (isUserPost) {
                                            const newLikedUserPosts = new Set(likedUserPosts)
                                            if (isLiked) {
                                              newLikedUserPosts.delete(post.id)
                                              setUserPosts(userPosts.map(p => p.id === post.id ? { ...p, likes: p.likes - 1 } : p))
                                            } else {
                                              newLikedUserPosts.add(post.id)
                                              setUserPosts(userPosts.map(p => p.id === post.id ? { ...p, likes: p.likes + 1 } : p))
                                              // Update interaction timestamp when liking
                                              setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                            }
                                            setLikedUserPosts(newLikedUserPosts)
                                          } else {
                                            const newLikedPosts = new Set(likedPosts)
                                            if (isLiked) {
                                              newLikedPosts.delete(post.id)
                                              setPosts(posts.map(p => p.id === post.id ? { ...p, likes: p.likes - 1 } : p))
                                            } else {
                                              newLikedPosts.add(post.id)
                                              setPosts(posts.map(p => p.id === post.id ? { ...p, likes: p.likes + 1 } : p))
                                              // Update interaction timestamp when liking
                                              setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                            }
                                            setLikedPosts(newLikedPosts)
                                          }
                                        } else if (icon === 'comment-alt') {
                                          const newOpenComments = new Set(openComments)
                                          if (openComments.has(post.id)) {
                                            newOpenComments.delete(post.id)
                                          } else {
                                            newOpenComments.add(post.id)
                                            // Update interaction timestamp when opening comments
                                            setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                          }
                                          setOpenComments(newOpenComments)
                                        } else if (icon === 'paper-plane-top') {
                                          setShowShareDialog(post.id)
                                          // Update interaction timestamp when sharing
                                          setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                        }
                                      }}
                                    >
                                      <img src={`/${icon}.svg`} alt={alt} width="20" height="20" />
                                      {count !== null && <span>{count}</span>}
                                    </button>
                                  )
                                })}
                              </div>

                              {/* Comments Section */}
                              {openComments.has(post.id) && (
                                <div className="post-comments-section">
                                  <div className="comments-list">
                                    {post.commentsList && post.commentsList.length > 0 ? (
                                      post.commentsList.map(comment => (
                                        <div key={comment.id} className="comment-item">
                                          <div className="comment-author-avatar">
                                            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                                              <circle cx="16" cy="16" r="16" fill="#E0E0E0"/>
                                              <path d="M16 10C14.34 10 13 11.34 13 13C13 14.66 14.34 16 16 16C17.66 16 19 14.66 19 13C19 11.34 17.66 10 16 10ZM16 18C13.67 18 10 19.17 10 21.33V22H22V21.33C22 19.17 18.33 18 16 18Z" fill="#999"/>
                                            </svg>
                                          </div>
                                          <div className="comment-content">
                                            <div className="comment-header">
                                              <strong className="comment-author">{comment.author}</strong>
                                              <span className="comment-time">{comment.time}</span>
                                            </div>
                                            <p className="comment-text">{comment.text}</p>
                                          </div>
                                        </div>
                                      ))
                                    ) : (
                                      <p style={{ padding: '1rem', textAlign: 'center', color: '#999' }}>No comments yet. Be the first to comment!</p>
                                    )}
                                  </div>
                                  <div className="comment-input-section">
                                    <input
                                      type="text"
                                      className="comment-input"
                                      placeholder="Write a comment..."
                                      value={commentInputs[post.id] || ''}
                                      onChange={(e) => setCommentInputs(prev => ({ ...prev, [post.id]: e.target.value }))}
                                      onKeyPress={(e) => {
                                        if (e.key === 'Enter' && commentInputs[post.id]?.trim()) {
                                          const currentTime = Date.now()
                                          const newComment = {
                                            id: Date.now(),
                                            author: `${accountData.name} ${accountData.surname}`,
                                            text: commentInputs[post.id].trim(),
                                            time: 'Just now'
                                          }
                                          const newCommentedPosts = new Set(commentedPosts)
                                          newCommentedPosts.add(post.id)
                                          setCommentedPosts(newCommentedPosts)
                                          // Update interaction timestamp when commenting
                                          setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                          
                                          if (isUserPost) {
                                            setUserPosts(userPosts.map(p => 
                                              p.id === post.id 
                                                ? { ...p, commentsList: [...(p.commentsList || []), newComment], comments: (p.comments || 0) + 1 }
                                                : p
                                            ))
                                          } else {
                                            setPosts(posts.map(p => 
                                              p.id === post.id 
                                                ? { ...p, commentsList: [...(p.commentsList || []), newComment], comments: (p.comments || 0) + 1 }
                                                : p
                                            ))
                                          }
                                          setCommentInputs(prev => ({ ...prev, [post.id]: '' }))
                                        }
                                      }}
                                    />
                                    <button
                                      className="comment-send-btn"
                                      onClick={() => {
                                        if (commentInputs[post.id]?.trim()) {
                                          const currentTime = Date.now()
                                          const newComment = {
                                            id: Date.now(),
                                            author: `${accountData.name} ${accountData.surname}`,
                                            text: commentInputs[post.id].trim(),
                                            time: 'Just now'
                                          }
                                          const newCommentedPosts = new Set(commentedPosts)
                                          newCommentedPosts.add(post.id)
                                          setCommentedPosts(newCommentedPosts)
                                          // Update interaction timestamp when commenting
                                          setPostInteractionTimestamps(prev => ({ ...prev, [post.id]: currentTime }))
                                          
                                          if (isUserPost) {
                                            setUserPosts(userPosts.map(p => 
                                              p.id === post.id 
                                                ? { ...p, commentsList: [...(p.commentsList || []), newComment], comments: (p.comments || 0) + 1 }
                                                : p
                                            ))
                                          } else {
                                            setPosts(posts.map(p => 
                                              p.id === post.id 
                                                ? { ...p, commentsList: [...(p.commentsList || []), newComment], comments: (p.comments || 0) + 1 }
                                                : p
                                            ))
                                          }
                                          setCommentInputs(prev => ({ ...prev, [post.id]: '' }))
                                        }
                                      }}
                                      disabled={!commentInputs[post.id]?.trim()}
                                    >
                                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                        <path d="M2.01 21L23 12L2.01 3L2 10L17 12L2 14L2.01 21Z" fill="currentColor"/>
                                      </svg>
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Share Dialog */}
                              {showShareDialog === post.id && (
                                <>
                                  <div 
                                    style={{ 
                                      position: 'fixed', 
                                      top: 0, 
                                      left: 0, 
                                      right: 0, 
                                      bottom: 0, 
                                      backgroundColor: 'rgba(0, 0, 0, 0.5)', 
                                      zIndex: 999 
                                    }}
                                    onClick={() => setShowShareDialog(null)}
                                  />
                                  <div className="share-dialog" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 1000 }}>
                                    <div className="share-dialog-header">
                                      <h3>Share Post</h3>
                                      <button 
                                        onClick={() => setShowShareDialog(null)}
                                        aria-label="Close"
                                      >
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                                          <path d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z" fill="#666"/>
                                        </svg>
                                      </button>
                                    </div>
                                    <div className="share-dialog-body">
                                      <p>Share this post via:</p>
                                      <div className="share-options">
                                        <button 
                                          className="share-option-btn"
                                          onClick={() => {
                                            navigator.clipboard.writeText(window.location.href)
                                            alert('Link copied to clipboard!')
                                            setShowShareDialog(null)
                                          }}
                                        >
                                          <img src="/copy.svg" alt="Copy" width="24" height="24" />
                                          Copy Link
                                        </button>
                                        <button 
                                          className="share-option-btn"
                                          onClick={() => {
                                            const text = `${postAuthor}: ${post.text || post.content}\n${window.location.href}`
                                            navigator.clipboard.writeText(text)
                                            alert('Post text copied to clipboard!')
                                            setShowShareDialog(null)
                                          }}
                                        >
                                          <img src="/copy.svg" alt="Copy" width="24" height="24" />
                                          Share via Message
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </>
                              )}
                            </div>
                          )
                        })
                      ) : (
                        <div className="profile-posts-empty">
                          <p>No saved posts yet. Save posts to see them here.</p>
                        </div>
                      )
                    })()
                  ) : null}
                </div>
              </main>
            </div>
            
            {/* Followers Modal */}
            {showFollowersModal && (
              <div className="user-list-modal-overlay" onClick={() => setShowFollowersModal(false)}>
                <div className="user-list-modal" onClick={(e) => e.stopPropagation()}>
                  <div className="user-list-modal-header">
                    <h2 className="user-list-modal-title">Followers</h2>
                    <button 
                      className="user-list-modal-close" 
                      onClick={() => setShowFollowersModal(false)}
                      aria-label="Close modal"
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </button>
                  </div>
                  <div className="user-list-modal-content">
                    {followersList.map(user => (
                      <div 
                        key={user.id} 
                        className="user-list-item user-list-item-clickable"
                        onClick={() => {
                          setViewingUserId(user.id)
                          setShowFollowersModal(false)
                          setActiveNav('profile')
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setViewingUserId(user.id)
                            setShowFollowersModal(false)
                            setActiveNav('profile')
                          }
                        }}
                      >
                        <img src={user.avatar} alt={`${user.name} ${user.surname}`} className="user-list-avatar" />
                        <div className="user-list-info">
                          <div className="user-list-name">{user.name} {user.surname}</div>
                          <div className="user-list-details">
                            <span className="user-list-group">{user.groupId}</span>
                            <span className="user-list-email">{user.email}</span>
                          </div>
                        </div>
                        <button 
                          className="user-list-action-btn user-list-action-btn-danger"
                          onClick={(e) => {
                            e.stopPropagation()
                            if (window.confirm(`Remove ${user.name} ${user.surname} from your followers?`)) {
                              setFollowersList(followersList.filter(u => u.id !== user.id))
                              setProfileFollowers(profileFollowers - 1)
                              alert(`${user.name} ${user.surname} has been removed from your followers.`)
                            }
                          }}
                        >
                          Remove from followers
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
            
            {/* Following Modal */}
            {showFollowingModal && (
              <div className="user-list-modal-overlay" onClick={() => setShowFollowingModal(false)}>
                <div className="user-list-modal" onClick={(e) => e.stopPropagation()}>
                  <div className="user-list-modal-header">
                    <h2 className="user-list-modal-title">Following</h2>
                    <button 
                      className="user-list-modal-close" 
                      onClick={() => setShowFollowingModal(false)}
                      aria-label="Close modal"
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </button>
                  </div>
                  <div className="user-list-modal-content">
                    {followingList.map(user => (
                      <div 
                        key={user.id} 
                        className="user-list-item user-list-item-clickable"
                        onClick={() => {
                          setViewingUserId(user.id)
                          setShowFollowingModal(false)
                          setActiveNav('profile')
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setViewingUserId(user.id)
                            setShowFollowingModal(false)
                            setActiveNav('profile')
                          }
                        }}
                      >
                        <img src={user.avatar} alt={`${user.name} ${user.surname}`} className="user-list-avatar" />
                        <div className="user-list-info">
                          <div className="user-list-name">{user.name} {user.surname}</div>
                          <div className="user-list-details">
                            <span className="user-list-group">{user.groupId}</span>
                            <span className="user-list-email">{user.email}</span>
                          </div>
                        </div>
                        <button 
                          className="user-list-action-btn user-list-action-btn-danger"
                          onClick={(e) => {
                            e.stopPropagation()
                            if (window.confirm(`Unfollow ${user.name} ${user.surname}?`)) {
                              setFollowingList(followingList.filter(u => u.id !== user.id))
                              setProfileFollowing(profileFollowing - 1)
                              alert(`You have unfollowed ${user.name} ${user.surname}.`)
                            }
                          }}
                        >
                          Unfollow
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : activeNav === 'messages' ? (
          <div className="messages-container">
            <aside className="chats-sidebar">
              <div className="chats-header">
                <h2 className="chats-title">Chats</h2>
                <div className="chats-search-wrapper" ref={searchResultsRef}>
                  <img src="/search.svg" alt="Search chats" className="chats-search-icon" />
                  <input 
                    type="text" 
                    placeholder="Search users..." 
                    className="chats-search-input"
                    aria-label="Search users"
                    value={chatSearchQuery}
                    onChange={(e) => setChatSearchQuery(e.target.value)}
                    onFocus={() => {
                      if (searchResults.length > 0) {
                        setShowSearchResults(true)
                      }
                    }}
                  />
                  {showSearchResults && searchResults.length > 0 && (
                    <div className="chat-search-results">
                      {searchResults.map(user => (
                        <div
                          key={user.id}
                          className="chat-search-result-item"
                          onClick={() => handleSelectUserFromSearch(user.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              handleSelectUserFromSearch(user.id)
                            }
                          }}
                        >
                          <div className="chat-search-result-avatar">
                            {user.avatar === '#00357A' ? (
                              <img 
                                src="/Polytech_Logo.png" 
                                alt={`${user.name} avatar`} 
                                className="chat-search-avatar-img" 
                              />
                            ) : (
                              <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                                <circle cx="20" cy="20" r="20" fill={user.avatar}/>
                                <path d="M20 12C17.79 12 16 13.79 16 16C16 18.21 17.79 20 20 20C22.21 20 24 18.21 24 16C24 13.79 22.21 12 20 12Z" fill="#FFFFFF"/>
                                <path d="M20 22C16.67 22 12 23.34 12 26.67V28H28V26.67C28 23.34 23.33 22 20 22Z" fill="#FFFFFF"/>
                              </svg>
                            )}
                          </div>
                          <div className="chat-search-result-name">{user.name}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="chat-filters" role="tablist">
                  {CHAT_FILTERS.map(filter => (
                    <button 
                      key={filter} 
                      className={`chat-filter-btn ${chatFilter === filter ? 'active' : ''}`}
                      onClick={() => setChatFilter(filter)}
                      role="tab"
                      aria-selected={chatFilter === filter}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
              </div>
              <div className="chats-list" role="list">
                {filteredChats.map(chat => (
                  <div 
                    key={chat.id} 
                    className={`chat-item ${selectedChat === chat.id ? 'active' : ''}`}
                    onClick={() => setSelectedChat(chat.id)}
                    role="listitem"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelectedChat(chat.id)
                      }
                    }}
                    aria-label={`Chat with ${chat.name}`}
                  >
                    <div className="chat-avatar">
                      {chat.avatar === '#00357A' ? (
                        <img 
                          src="/Polytech_Logo.png" 
                          alt={`${chat.name} avatar`} 
                          className="chat-avatar-img" 
                        />
                      ) : (
                        <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                          <circle cx="20" cy="20" r="20" fill={chat.avatar}/>
                          <path d="M20 12C17.79 12 16 13.79 16 16C16 18.21 17.79 20 20 20C22.21 20 24 18.21 24 16C24 13.79 22.21 12 20 12Z" fill="#FFFFFF"/>
                          <path d="M20 22C16.67 22 12 23.34 12 26.67V28H28V26.67C28 23.34 23.33 22 20 22Z" fill="#FFFFFF"/>
                        </svg>
                      )}
                    </div>
                    <div className="chat-info">
                      <div className="chat-name-row">
                        <span className="chat-name">
                          {pinnedChats.has(chat.id) && (
                            <img src="/pin.svg" alt="Pinned" className="chat-pin-icon" width="14" height="14" />
                          )}
                          {chat.name}
                        </span>
                        <span className="chat-time">{chat.time}</span>
                      </div>
                      <div className="chat-message-row">
                        <span className="chat-last-message">{chat.lastMessage}</span>
                        {chat.sent && !chat.read && (
                          <img src="/check.svg" alt="Sent" className="chat-check-icon" width="16" height="16" />
                        )}
                        {chat.read && (
                          <img src="/check.svg" alt="Read" className="chat-check-icon chat-check-read" width="16" height="16" />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </aside>
            <main className="messages-main">
              {activeChat ? (
                <>
                  <div className="message-header">
                    <div className="message-header-left">
                      <div className="message-header-avatar">
                        {activeChat.avatar === '#00357A' ? (
                          <img 
                            src="/Polytech_Logo.png" 
                            alt={`${activeChat.name} avatar`} 
                            className="message-avatar-img" 
                          />
                        ) : (
                          <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                            <circle cx="20" cy="20" r="20" fill={activeChat.avatar}/>
                            <path d="M20 12C17.79 12 16 13.79 16 16C16 18.21 17.79 20 20 20C22.21 20 24 18.21 24 16C24 13.79 22.21 12 20 12Z" fill="#FFFFFF"/>
                            <path d="M20 22C16.67 22 12 23.34 12 26.67V28H28V26.67C28 23.34 23.33 22 20 22Z" fill="#FFFFFF"/>
                          </svg>
                        )}
                      </div>
                      <div className="message-header-info">
                        <div className="message-header-name">{activeChat.name}</div>
                        {isTyping[selectedChat] ? (
                          <div className="message-header-status typing-status-header">
                            <div className="typing-dots-small">
                              <span></span>
                              <span></span>
                              <span></span>
                            </div>
                            <span>typing...</span>
                          </div>
                        ) : (
                        <div className="message-header-status">Active 2h ago</div>
                        )}
                      </div>
                    </div>
                    <div className="message-header-actions">
                      <button 
                        className="message-action-btn" 
                        aria-label="Call"
                        onClick={() => {
                          setCallType('call')
                          setCallRecipient(activeChat)
                          setCallStatus('ringing')
                          setCurrentPage(PAGES.CALL)
                        }}
                      >
                        <img src="/phone-call.svg" alt="Call" width="20" height="20" />
                      </button>
                      <button 
                        className="message-action-btn" 
                        aria-label="Video call"
                        onClick={() => {
                          setCallType('videocall')
                          setCallRecipient(activeChat)
                          setCallStatus('ringing')
                          setCurrentPage(PAGES.VIDEO_CALL)
                        }}
                      >
                        <img src="/video-camera-alt.svg" alt="Video call" width="20" height="20" />
                      </button>
                      <div className="chat-menu-container" ref={chatMenuRef}>
                        <button 
                          className="message-action-btn" 
                          aria-label="More options"
                          onClick={() => setShowChatMenu(!showChatMenu)}
                        >
                        <img src="/menu-dots.svg" alt="More" width="20" height="20" />
                        </button>
                        {showChatMenu && (
                          <div className="chat-menu-dropdown">
                            <button 
                              className="chat-menu-item"
                              onClick={handlePinChat}
                            >
                              <img src="/pin.svg" alt="Pin" width="16" height="16" />
                              <span>{pinnedChats.has(selectedChat) ? 'Unpin' : 'Pin'}</span>
                            </button>
                            <button 
                              className="chat-menu-item"
                              onClick={handleMuteChat}
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M11 5L6 9H2v6h4l5 4V5zM19 9l-6 6M13 9l6 6"/>
                              </svg>
                              <span>{mutedChats.has(selectedChat) ? 'Unmute' : 'Mute'}</span>
                            </button>
                            <button 
                              className="chat-menu-item"
                              onClick={handleArchiveChat}
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4"/>
                              </svg>
                              <span>{archivedChats.has(selectedChat) ? 'Unarchive' : 'Archive'}</span>
                            </button>
                            <button 
                              className="chat-menu-item chat-menu-item-danger"
                              onClick={handleDeleteChat}
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                              </svg>
                              <span>Delete Chat</span>
                            </button>
                            {activeChat && !AVAILABLE_GROUP_NUMBERS.includes(activeChat.name) && (
                            <button 
                              className="chat-menu-item chat-menu-item-danger"
                              onClick={handleBlockUser}
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="10"/>
                                <path d="M4.93 4.93l14.14 14.14"/>
                              </svg>
                                <span>
                                  {blockedUsers.some(user => 
                                    user.name === activeChat.name || 
                                    user.email === activeChat.email
                                  ) ? 'Unblock User' : 'Block User'}
                                </span>
                      </button>
                            )}
                    </div>
                        )}
                  </div>
                    </div>
                  </div>
                  <div className="messages-area" ref={messagesAreaRef} role="log" aria-live="polite" aria-label="Chat messages">
                    {activeChat && activeChat.messages.length > 0 && (() => {
                      // Get the date of the first message for the date separator
                      const firstMessage = activeChat.messages[0]
                      let firstMessageDate
                      if (firstMessage.timestamp) {
                        firstMessageDate = new Date(firstMessage.timestamp)
                      } else if (firstMessage.time) {
                        firstMessageDate = new Date(firstMessage.time)
                        if (isNaN(firstMessageDate.getTime())) {
                          firstMessageDate = new Date()
                        }
                      } else {
                        firstMessageDate = new Date()
                      }
                      return (
                        <div className="message-date-separator">
                          {formatDateSeparator(firstMessageDate)}
                        </div>
                      )
                    })()}
                    {activeChat && activeChat.messages.map((msg, index) => {
                      const isGroupChat = AVAILABLE_GROUP_NUMBERS.includes(activeChat.name)
                      const messageStatus = msg.status || (msg.sender === 'me' ? 'sent' : null)
                      
                      // Use timestamp if available, otherwise parse time field, fallback to current time
                      let messageDate
                      if (msg.timestamp) {
                        messageDate = new Date(msg.timestamp)
                      } else if (msg.time) {
                        // Try to parse the time string
                        messageDate = new Date(msg.time)
                        if (isNaN(messageDate.getTime())) {
                          messageDate = new Date()
                        }
                      } else {
                        messageDate = new Date()
                      }
                      
                      // Format time only (HH:MM) for individual messages
                      const displayTime = formatTimeOnly(messageDate)
                      
                      // Extract sender name from message text for group chats (format: "Name: message")
                      let senderName = null
                      let messageText = msg.text
                      if (isGroupChat && msg.sender === 'them') {
                        const colonIndex = msg.text.indexOf(':')
                        if (colonIndex > 0) {
                          senderName = msg.text.substring(0, colonIndex).trim()
                          messageText = msg.text.substring(colonIndex + 1).trim()
                        }
                      }
                      
                      // Determine if this is part of a consecutive message group
                      const prevMessage = index > 0 ? activeChat.messages[index - 1] : null
                      const nextMessage = index < activeChat.messages.length - 1 ? activeChat.messages[index + 1] : null
                      
                      // For group chats, check if previous/next message is from same sender
                      let isFirstInGroup = true
                      let isLastInGroup = true
                      let showSenderName = false
                      let showAvatar = false
                      let isDifferentUser = false
                      
                      if (isGroupChat && msg.sender === 'them') {
                        // Check if previous message is from same sender
                        if (prevMessage && prevMessage.sender === 'them') {
                          const prevColonIndex = prevMessage.text.indexOf(':')
                          const prevSenderName = prevColonIndex > 0 
                            ? prevMessage.text.substring(0, prevColonIndex).trim() 
                            : null
                          if (prevSenderName === senderName) {
                            isFirstInGroup = false
                          } else {
                            isDifferentUser = true
                          }
                        } else {
                          isDifferentUser = true
                        }
                        
                        // Check if next message is from same sender
                        if (nextMessage && nextMessage.sender === 'them') {
                          const nextColonIndex = nextMessage.text.indexOf(':')
                          const nextSenderName = nextColonIndex > 0 
                            ? nextMessage.text.substring(0, nextColonIndex).trim() 
                            : null
                          if (nextSenderName === senderName) {
                            isLastInGroup = false
                          }
                        }
                        
                        // Show sender name if this is the first message from this sender
                        showSenderName = isFirstInGroup && senderName
                        // Show avatar only on the last message of a group
                        showAvatar = isLastInGroup
                      } else if (isGroupChat && msg.sender === 'me') {
                        // For my messages, check if previous/next is also from me
                        isFirstInGroup = !prevMessage || prevMessage.sender !== 'me'
                        isLastInGroup = !nextMessage || nextMessage.sender !== 'me'
                        isDifferentUser = isFirstInGroup && prevMessage && prevMessage.sender === 'them'
                      } else {
                        // Regular chat (not group)
                        isDifferentUser = prevMessage && prevMessage.sender !== msg.sender
                      }
                      
                      // Determine check mark status
                      // Show two check marks if message is read AND followed by a message from opposite user
                      const getStatusIcon = () => {
                        if (msg.sender !== 'me') return null
                        if (messageStatus === 'sending') {
                          return <span className="message-status-sending" aria-label="Sending">⏳</span>
                        }
                        if (messageStatus === 'error') {
                          return <span className="message-status-error" aria-label="Failed to send">⚠️</span>
                        }
                        
                        // Check if next message is from opposite user
                        const isFollowedByOppositeUser = nextMessage && nextMessage.sender !== 'me'
                        
                        // If message is read and followed by opposite user, show two check marks
                        if (messageStatus === 'read' || (messageStatus === 'delivered' && isFollowedByOppositeUser)) {
                      return (
                            <span className="message-check-marks read" aria-label="Message read">
                              <span className="check-mark">✓</span>
                              <span className="check-mark">✓</span>
                            </span>
                          )
                        }
                        if (messageStatus === 'delivered') {
                          return (
                            <span className="message-check-marks delivered" aria-label="Message delivered">
                              <span className="check-mark">✓</span>
                              <span className="check-mark">✓</span>
                            </span>
                          )
                        }
                        if (messageStatus === 'sent') {
                          return (
                            <span className="message-check-marks sent" aria-label="Message sent">
                              <span className="check-mark">✓</span>
                            </span>
                          )
                        }
                        return null
                      }
                      
                      return (
                        <div 
                          key={msg.id} 
                          className={`message-wrapper message-appear ${isGroupChat && msg.sender === 'them' ? 'group-message' : ''} ${messageStatus === 'error' ? 'message-error' : ''} ${isDifferentUser ? 'message-different-user' : ''} ${isFirstInGroup ? 'message-first-in-group' : ''} ${isLastInGroup ? 'message-last-in-group' : ''}`}
                        >
                          {isGroupChat && msg.sender === 'them' && showAvatar && (
                            <div className="group-message-avatar-container">
                              <div className="group-message-avatar">
                                {activeChat.avatar === '#00357A' ? (
                                  <img 
                                    src="/Polytech_Logo.png" 
                                    alt={`${senderName || 'Member'} avatar`} 
                                    className="group-message-avatar-img" 
                                  />
                                ) : (
                                  <svg width="32" height="32" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                                    <circle cx="20" cy="20" r="20" fill={activeChat.avatar}/>
                                    <path d="M20 12C17.79 12 16 13.79 16 16C16 18.21 17.79 20 20 20C22.21 20 24 18.21 24 16C24 13.79 22.21 12 20 12Z" fill="#FFFFFF"/>
                                    <path d="M20 22C16.67 22 12 23.34 12 26.67V28H28V26.67C28 23.34 23.33 22 20 22Z" fill="#FFFFFF"/>
                                  </svg>
                                )}
                              </div>
                            </div>
                          )}
                          <div className="group-message-content">
                            {showSenderName && (
                              <div className="group-message-sender-name-label">{senderName}</div>
                          )}
                          <div 
                              className={`message-bubble ${msg.sender === 'me' ? 'sent' : 'received'} ${isGroupChat && msg.sender === 'them' ? 'group-bubble' : ''} ${messageStatus === 'sending' ? 'message-sending' : ''} ${messageStatus === 'error' ? 'message-failed' : ''} ${!isFirstInGroup ? 'message-continued' : ''}`}
                          >
                            <div className="message-text">
                              {messageText}
                                {messageStatus === 'error' && (
                                  <button 
                                    className="message-retry-btn" 
                                    onClick={() => handleRetryMessage(msg.id, msg.text)}
                                    aria-label="Retry sending message"
                                    title="Retry"
                                  >
                                    ↻
                                  </button>
                                )}
                                <span className="message-inline-meta">
                                  {getStatusIcon()}
                                <span className="message-time">{displayTime}</span>
                              </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                  <div className="message-input-area">
                    <div className="message-attach-wrapper" style={{ position: 'relative' }}>
                      <input
                        type="file"
                        ref={messageFileInputRef}
                        onChange={handleMessageFileChange}
                        style={{ display: 'none' }}
                        aria-label="Attach file"
                      />
                      <button className="message-attach-btn" aria-label="Attach file" onClick={handleMessageFileClick}>
                        <img src="/paperclip.svg" alt="Attach file" width="20" height="20" />
                      </button>
                    </div>
                    <div className="message-input-wrapper">
                      <div className="message-input-field-container">
                      <input 
                        type="text" 
                        placeholder="Message" 
                        className="message-input-field"
                        value={messageInput}
                        onChange={(e) => setMessageInput(e.target.value)}
                        onKeyPress={handleMessageKeyPress}
                        aria-label="Type a message"
                          autoComplete="off"
                          autoCorrect="off"
                          autoCapitalize="off"
                          spellCheck="false"
                      />
                      <button 
                        className="message-send-btn" 
                        aria-label="Send message" 
                        onClick={handleMessageSend}
                        disabled={!messageInput.trim() && !messageMedia}
                        style={{
                          backgroundColor: messageMedia ? '#00357A' : 'transparent',
                          opacity: (messageInput.trim() || messageMedia) ? 1 : 0.5,
                          cursor: (messageInput.trim() || messageMedia) ? 'pointer' : 'not-allowed'
                        }}
                      >
                        <img 
                          src="/paper-plane.svg" 
                          alt="Send message" 
                          width="20" 
                          height="20"
                          style={{
                            filter: messageMedia ? 'brightness(0) invert(1)' : 'none',
                            opacity: messageMedia ? 1 : (messageInput.trim() ? 1 : 0.5)
                          }}
                        />
                      </button>
                    </div>
                    </div>
                    <div className="message-emoji-wrapper" style={{ position: 'relative' }} ref={emojiPickerRef}>
                      <button 
                        className="message-emoji-btn" 
                        aria-label="Add emoji"
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                      >
                        <img src="/grin.svg" alt="Add emoji" width="20" height="20" />
                      </button>
                      {showEmojiPicker && (
                        <div className="emoji-picker">
                          <div className="emoji-picker-grid">
                            {commonEmojis.map((emoji, index) => (
                              <button
                                key={index}
                                className="emoji-item"
                                onClick={() => handleEmojiClick(emoji)}
                                aria-label={`Add ${emoji} emoji`}
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              ) : null}
            </main>
          </div>
        ) : (
        <div className="dashboard-container">
          <aside className="dashboard-sidebar">
            <div className="profile-card">
              <div className="profile-header">
                  <img 
                    src={profilePhoto} 
                    alt="Student profile" 
                    className="profile-avatar" 
                    style={{ cursor: 'pointer' }}
                    onClick={() => setActiveNav('profile')}
                  />
                <div className="profile-info">
                  <h3 
                    className="profile-name" 
                    style={{ cursor: 'pointer' }}
                    onClick={() => setActiveNav('profile')}
                  >
                    {accountData.name} {accountData.surname}
                  </h3>
                  <p className="profile-id">{accountData.groupId}</p>
                  {accountData.info && <p className="profile-degree">{accountData.info}</p>}
                </div>
              </div>
            </div>
          </aside>
          <main className="dashboard-main">
            <div className="post-creation">
              <div className="post-creation-header" onClick={() => setShowPostModal(true)}>
                <img src={profilePhoto} alt="Your profile" className="post-creation-avatar" />
                <button className="post-creation-input-trigger" type="button">
                  Start a post
                </button>
              </div>
              <div className="post-creation-actions">
                <button className="post-creation-action-btn" type="button" onClick={() => setShowPostModal(true)}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" fill="#70B5F9"/>
                  </svg>
                  <span>Media</span>
                </button>
                <button className="post-creation-action-btn" type="button" onClick={() => setShowPostModal(true)}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" fill="#9C27B0"/>
                  </svg>
                  <span>Quiz</span>
                </button>
                <button className="post-creation-action-btn" type="button" onClick={() => setShowPostModal(true)}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-7 12h-2v-2h2v2zm0-4h-2V6h2v4z" fill="#FF9800"/>
                  </svg>
                  <span>Announcement</span>
                </button>
              </div>
            </div>
            
            {/* Post Creation Modal (LinkedIn style) */}
            {showPostModal && (
              <>
                <div 
                  className="post-modal-overlay"
                  onClick={() => {
                    if (!postText.trim()) {
                      setShowPostModal(false)
                      setPostText('')
                      setPostMedia(null)
                      setPostVisibility('Anyone')
                      setShowVisibilityDropdown(false)
                    }
                  }}
                />
                <div className="post-modal">
                  <div className="post-modal-header">
                    <h3 className="post-modal-title">Create a post</h3>
                    <button 
                      className="post-modal-close"
                      onClick={() => {
                        setShowPostModal(false)
                        setPostText('')
                        setPostMedia(null)
                        setPostVisibility('Anyone')
                        setShowVisibilityDropdown(false)
                      }}
                      aria-label="Close"
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <path d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z" fill="currentColor"/>
                      </svg>
                    </button>
                  </div>
                  <div className="post-modal-body">
                    <div className="post-modal-user">
                      <img src={profilePhoto} alt="Your profile" className="post-modal-avatar" />
                      <div className="post-modal-user-info">
                        <div className="post-modal-user-name">{accountData.name} {accountData.surname}</div>
                        <div className="post-modal-audience-selector" style={{ position: 'relative' }}>
                          <button 
                            className="post-audience-btn" 
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setShowVisibilityDropdown(!showVisibilityDropdown)
                            }}
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" fill="currentColor"/>
                            </svg>
                            {postVisibility}
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{ marginLeft: '4px' }}>
                              <path d="M7 10l5 5 5-5z" fill="currentColor"/>
                            </svg>
                          </button>
                          {showVisibilityDropdown && (
                            <>
                              <div 
                                style={{ 
                                  position: 'fixed', 
                                  top: 0, 
                                  left: 0, 
                                  right: 0, 
                                  bottom: 0, 
                                  zIndex: 998 
                                }}
                                onClick={() => setShowVisibilityDropdown(false)}
                              />
                              <div 
                                className="post-audience-dropdown"
                                style={{ 
                                  position: 'absolute', 
                                  top: '100%', 
                                  left: 0, 
                                  marginTop: '0.5rem',
                                  backgroundColor: 'white',
                                  border: '1px solid #e0e0e0',
                                  borderRadius: '8px',
                                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                                  zIndex: 999,
                                  minWidth: '200px',
                                  maxHeight: '300px',
                                  overflowY: 'auto'
                                }}
                              >
                                <button
                                  className="post-audience-option"
                                  style={{
                                    display: 'block',
                                    width: '100%',
                                    padding: '0.75rem 1rem',
                                    textAlign: 'left',
                                    border: 'none',
                                    background: 'none',
                                    cursor: 'pointer',
                                    fontSize: '0.875rem',
                                    color: postVisibility === 'Anyone' ? '#00357A' : '#333',
                                    fontWeight: postVisibility === 'Anyone' ? '600' : '400',
                                    borderBottom: '1px solid #f0f0f0'
                                  }}
                                  onClick={() => {
                                    setPostVisibility('Anyone')
                                    setShowVisibilityDropdown(false)
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" fill="currentColor"/>
                                    </svg>
                                    Anyone
                        </div>
                                </button>
                                {AVAILABLE_GROUP_NUMBERS.map(group => (
                                  <button
                                    key={group}
                                    className="post-audience-option"
                                    style={{
                                      display: 'block',
                                      width: '100%',
                                      padding: '0.75rem 1rem',
                                      textAlign: 'left',
                                      border: 'none',
                                      background: 'none',
                                      cursor: 'pointer',
                                      fontSize: '0.875rem',
                                      color: postVisibility === group ? '#00357A' : '#333',
                                      fontWeight: postVisibility === group ? '600' : '400',
                                      borderBottom: '1px solid #f0f0f0'
                                    }}
                                    onClick={() => {
                                      setPostVisibility(group)
                                      setShowVisibilityDropdown(false)
                                    }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                                        <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" fill="currentColor"/>
                                      </svg>
                                      {group}
                                    </div>
                                  </button>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="post-modal-textarea-wrapper">
                      <textarea
                        className="post-modal-textarea"
                        placeholder="What do you want to talk about?"
                        value={postText}
                        onChange={(e) => setPostText(e.target.value)}
                        rows={4}
                        autoFocus
                      />
                    </div>
                    {postMedia && (
                      <div className="post-modal-media-preview">
                        <img src={postMedia} alt="Preview" className="post-media-preview-img" />
                        <button 
                          className="post-media-remove"
                          onClick={() => setPostMedia(null)}
                          aria-label="Remove media"
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                            <path d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z" fill="white"/>
                          </svg>
                        </button>
                      </div>
                    )}
                    <div className="post-modal-actions">
                      <div className="post-modal-action-icons">
                        <label className="post-modal-icon-btn" htmlFor="post-media-upload">
                <input 
                            type="file"
                            id="post-media-upload"
                            accept="image/*,video/*"
                            style={{ display: 'none' }}
                            onChange={(e) => {
                              const file = e.target.files?.[0]
                              if (file) {
                                const reader = new FileReader()
                                reader.onloadend = () => {
                                  setPostMedia(reader.result)
                                }
                                reader.readAsDataURL(file)
                              }
                            }}
                          />
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                            <path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z" fill="#70B5F9"/>
                          </svg>
                        </label>
                        <button className="post-modal-icon-btn" type="button">
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                            <path d="M17 10.5V7a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h12a1 1 0 001-1v-3.5l4 4v-11l-4 4z" fill="#7FC15E"/>
                          </svg>
                        </button>
                        <button className="post-modal-icon-btn" type="button">
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                            <path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11zM5 8V6h14v2H5z" fill="#E7A33E"/>
                          </svg>
                        </button>
                        <button className="post-modal-icon-btn" type="button">
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                            <path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z" fill="#FC9295"/>
                          </svg>
                        </button>
                      </div>
                    <button 
                        className="post-modal-submit-btn"
                        disabled={!postText.trim()}
                        onClick={() => {
                          if (postText.trim()) {
                            const newPost = {
                              id: Date.now(),
                              author: `${accountData.name} ${accountData.surname}`,
                              authorAvatar: '#00357A',
                              content: postMedia ? 'image' : 'text',
                              image: postMedia || undefined,
                              text: postText,
                              likes: 0,
                              comments: 0,
                              time: 'Just now',
                              commentsList: []
                            }
                            setPosts([newPost, ...posts])
                            setPostText('')
                            setPostMedia(null)
                            setPostVisibility('Anyone')
                            setShowVisibilityDropdown(false)
                            setShowPostModal(false)
                          }
                        }}
                      >
                        Post
                  </button>
              </div>
            </div>
                </div>
              </>
            )}
              <div className="post-feed" role="feed" aria-label="Posts">
              {posts.map(post => {
                const isLiked = likedPosts.has(post.id)
                return (
                  <article key={post.id} className="post-card">
                  <div className="post-header">
                    <div className="post-author">
                      <div className="author-avatar">
                          <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                          <circle cx="20" cy="20" r="20" fill={post.authorAvatar}/>
                          <path d="M20 12C17.79 12 16 13.79 16 16C16 18.21 17.79 20 20 20C22.21 20 24 18.21 24 16C24 13.79 22.21 12 20 12Z" fill="#FFFFFF"/>
                          <path d="M20 22C16.67 22 12 23.34 12 26.67V28H28V26.67C28 23.34 23.33 22 20 22Z" fill="#FFFFFF"/>
                        </svg>
                      </div>
                      <div className="author-info">
                        <span className="author-name">{post.author}</span>
                        <span className="post-time">{post.time}</span>
                      </div>
                    </div>
                    <div style={{ position: 'relative' }}>
                      <button 
                        className="post-menu" 
                        aria-label="More options"
                        onClick={(e) => {
                          e.stopPropagation()
                          setOpenPostMenu(openPostMenu === post.id ? null : post.id)
                        }}
                      >
                        <img src="/menu-dots.svg" alt="More options" width="24" height="24" />
                      </button>
                      {openPostMenu === post.id && (
                        <>
                          <div 
                            style={{ 
                              position: 'fixed', 
                              top: 0, 
                              left: 0, 
                              right: 0, 
                              bottom: 0, 
                              zIndex: 998 
                            }}
                            onClick={() => setOpenPostMenu(null)}
                          />
                          <div className="post-menu-dropdown" style={{ position: 'absolute', top: '100%', right: 0, zIndex: 999 }}>
                            <button 
                              className="post-menu-item"
                              onClick={() => {
                                const newSavedPosts = new Set(savedPosts)
                                if (savedPosts.has(post.id)) {
                                  newSavedPosts.delete(post.id)
                                  alert('Post removed from saved posts')
                                } else {
                                  newSavedPosts.add(post.id)
                                  alert('Post saved!')
                                }
                                setSavedPosts(newSavedPosts)
                                setOpenPostMenu(null)
                              }}
                            >
                              <img src="/save.svg" alt="Save" width="20" height="20" />
                              {savedPosts.has(post.id) ? 'Unsave post' : 'Save post'}
                            </button>
                            <button 
                              className="post-menu-item"
                              onClick={() => {
                                navigator.clipboard.writeText(window.location.href)
                                alert('Post link copied to clipboard!')
                                setOpenPostMenu(null)
                              }}
                            >
                              <img src="/copy.svg" alt="Copy" width="20" height="20" />
                              Copy link
                            </button>
                            {post.author === accountData.name + ' ' + accountData.surname && (
                              <button 
                                className="post-menu-item"
                                onClick={() => {
                                  if (window.confirm('Are you sure you want to delete this post?')) {
                                    setPosts(posts.filter(p => p.id !== post.id))
                                    alert('Post deleted!')
                                  }
                                  setOpenPostMenu(null)
                                }}
                              >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                  <path d="M6 19C6 20.1 6.9 21 8 21H16C17.1 21 18 20.1 18 19V7H6V19ZM19 4H15.5L14.5 3H9.5L8.5 4H5V6H19V4Z" stroke="currentColor" strokeWidth="2" fill="none"/>
                                </svg>
                                Delete post
                              </button>
                            )}
                            <button 
                              className="post-menu-item"
                              onClick={() => {
                                alert('Post reported. Thank you for keeping our community safe!')
                                setOpenPostMenu(null)
                              }}
                            >
                              <img src="/report.svg" alt="Report" width="20" height="20" />
                              Report post
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="post-content">
                    {post.content === 'algorithm' ? (
                      <div className="algorithm-comparison">
                        {['DIJKSTRA\'s ALGORITHM', 'TSINGHUA\'S NEW ALGORITHM'].map((title, idx) => (
                          <div key={idx} className="algorithm-side">
                            <h4>{title}</h4>
                            <div className="algorithm-visual">
                              <div className="node-grid">
                                {[1,2,3,4].map(n => <div key={n} className="node">{n}</div>)}
                              </div>
                                <svg className="algorithm-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                                <line x1="20" y1="20" x2="80" y2="80" stroke="#FFC107" strokeWidth="2"/>
                                {idx === 0 && <line x1="80" y1="20" x2="20" y2="80" stroke="#FFC107" strokeWidth="2"/>}
                                {[['20','20','80','20'],['80','20','80','80'],['80','80','20','80'],['20','80','20','20']].map(([x1,y1,x2,y2], i) => (
                                  <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#00357A" strokeWidth="1" strokeDasharray="3,3"/>
                                ))}
                                {idx === 1 && <circle cx="50" cy="60" r="3" fill="#FFC107"/>}
                              </svg>
                            </div>
                          </div>
                        ))}
                        <div className="algorithm-arrow">
                            <svg width="60" height="60" viewBox="0 0 60 60" fill="none" aria-hidden="true">
                            <path d="M20 30L40 30M40 30L35 25M40 30L35 35" stroke="#FFC107" strokeWidth="4" strokeLinecap="round"/>
                          </svg>
                        </div>
                      </div>
                    ) : post.content === 'image' ? (
                      <div className="post-image-content">
                        {post.text && <p style={{ marginBottom: '1rem' }}>{post.text}</p>}
                        {post.image && (
                          <img 
                            src={post.image} 
                            alt="Post content" 
                            style={{ 
                              width: '100%', 
                              maxHeight: '500px', 
                              objectFit: 'contain',
                              borderRadius: '8px',
                              backgroundColor: '#f9f9f9'
                            }}
                            onError={(e) => {
                              // Fallback if image fails to load
                              e.target.src = 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/Tux.svg/300px-Tux.svg.png'
                            }}
                          />
                        )}
                      </div>
                    ) : (
                      <div className="post-text">
                        {post.content === 'announcement' && (
                          <div className="announcement-badge">
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                              <path d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM13 17H11V15H13V17ZM13 13H11V7H13V13Z" fill="#4CAF50"/>
                            </svg>
                            <span>Announcement</span>
                          </div>
                        )}
                        <p>{post.text}</p>
                      </div>
                    )}
                  </div>
                  <div className="post-footer">
                    {[['hands-clapping', 'Like', post.likes, isLiked], ['comment-alt', 'Comment', post.comments, openComments.has(post.id)], ['paper-plane-top', 'Share', null, showShareDialog === post.id]].map(([icon, alt, count, isActive]) => (
                        <button 
                          key={icon} 
                          className={`post-action ${isActive ? (icon === 'comment-alt' ? 'post-action-comment-active' : icon === 'paper-plane-top' ? 'post-action-share-active' : 'post-action-liked') : ''}`}
                          aria-label={`${alt}${count ? ` (${count})` : ''}`}
                          onClick={() => {
                            if (icon === 'hands-clapping') {
                              const newLikedPosts = new Set(likedPosts)
                              if (isLiked) {
                                newLikedPosts.delete(post.id)
                                setPosts(posts.map(p => p.id === post.id ? { ...p, likes: p.likes - 1 } : p))
                              } else {
                                newLikedPosts.add(post.id)
                                setPosts(posts.map(p => p.id === post.id ? { ...p, likes: p.likes + 1 } : p))
                              }
                              setLikedPosts(newLikedPosts)
                            } else if (icon === 'comment-alt') {
                              const newOpenComments = new Set(openComments)
                              if (openComments.has(post.id)) {
                                newOpenComments.delete(post.id)
                              } else {
                                newOpenComments.add(post.id)
                              }
                              setOpenComments(newOpenComments)
                            } else if (icon === 'paper-plane-top') {
                              setShowShareDialog(post.id)
                            }
                          }}
                        >
                        <img src={`/${icon}.svg`} alt={alt} width="20" height="20" />
                        {count !== null && <span>{count}</span>}
                      </button>
                    ))}
                  </div>

                  {/* Comments Section */}
                  {openComments.has(post.id) && (
                    <div className="post-comments-section">
                      <div className="comments-list">
                        {post.commentsList && post.commentsList.length > 0 ? (
                          post.commentsList.map(comment => (
                            <div key={comment.id} className="comment-item">
                              <div className="comment-author-avatar">
                                <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                                  <circle cx="16" cy="16" r="16" fill="#E0E0E0"/>
                                  <path d="M16 10C14.34 10 13 11.34 13 13C13 14.66 14.34 16 16 16C17.66 16 19 14.66 19 13C19 11.34 17.66 10 16 10ZM16 18C13.67 18 10 19.17 10 21.33V22H22V21.33C22 19.17 18.33 18 16 18Z" fill="#999"/>
                                </svg>
                              </div>
                              <div className="comment-content">
                                <div className="comment-header">
                                  <strong className="comment-author">{comment.author}</strong>
                                  <span className="comment-time">{comment.time}</span>
                                </div>
                                <p className="comment-text">{comment.text}</p>
                              </div>
                            </div>
                          ))
                        ) : (
                          <p style={{ padding: '1rem', textAlign: 'center', color: '#999' }}>No comments yet. Be the first to comment!</p>
                        )}
                      </div>
                      <div className="comment-input-section">
                        <input
                          type="text"
                          className="comment-input"
                          placeholder="Write a comment..."
                          value={commentInputs[post.id] || ''}
                          onChange={(e) => setCommentInputs(prev => ({ ...prev, [post.id]: e.target.value }))}
                          onKeyPress={(e) => {
                            if (e.key === 'Enter' && commentInputs[post.id]?.trim()) {
                              const newComment = {
                                id: Date.now(),
                                author: `${accountData.name} ${accountData.surname}`,
                                text: commentInputs[post.id].trim(),
                                time: 'Just now'
                              }
                              // Track that user commented on this post
                              const newCommentedPosts = new Set(commentedPosts)
                              newCommentedPosts.add(post.id)
                              setCommentedPosts(newCommentedPosts)
                              
                              setPosts(posts.map(p => 
                                p.id === post.id 
                                  ? { ...p, commentsList: [...(p.commentsList || []), newComment], comments: (p.comments || 0) + 1 }
                                  : p
                              ))
                              setCommentInputs(prev => ({ ...prev, [post.id]: '' }))
                            }
                          }}
                        />
                        <button
                          className="comment-send-btn"
                          onClick={() => {
                            if (commentInputs[post.id]?.trim()) {
                              const newComment = {
                                id: Date.now(),
                                author: `${accountData.name} ${accountData.surname}`,
                                text: commentInputs[post.id].trim(),
                                time: 'Just now'
                              }
                              // Track that user commented on this post
                              const newCommentedPosts = new Set(commentedPosts)
                              newCommentedPosts.add(post.id)
                              setCommentedPosts(newCommentedPosts)
                              
                              setPosts(posts.map(p => 
                                p.id === post.id 
                                  ? { ...p, commentsList: [...(p.commentsList || []), newComment], comments: (p.comments || 0) + 1 }
                                  : p
                              ))
                              setCommentInputs(prev => ({ ...prev, [post.id]: '' }))
                            }
                          }}
                          disabled={!commentInputs[post.id]?.trim()}
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M2.01 21L23 12L2.01 3L2 10L17 12L2 14L2.01 21Z" fill="currentColor"/>
                          </svg>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Share Dialog */}
                  {showShareDialog === post.id && (
                    <>
                      <div 
                        style={{ 
                          position: 'fixed', 
                          top: 0, 
                          left: 0, 
                          right: 0, 
                          bottom: 0, 
                          backgroundColor: 'rgba(0, 0, 0, 0.5)', 
                          zIndex: 999 
                        }}
                        onClick={() => setShowShareDialog(null)}
                      />
                      <div className="share-dialog" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 1000 }}>
                        <div className="share-dialog-header">
                          <h3>Share Post</h3>
                          <button 
                            onClick={() => setShowShareDialog(null)}
                            aria-label="Close"
                          >
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                              <path d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z" fill="#666"/>
                            </svg>
                          </button>
                        </div>
                        <div className="share-dialog-body">
                          <p>Share this post via:</p>
                          <div className="share-options">
                            <button 
                              className="share-option-btn"
                              onClick={() => {
                                navigator.clipboard.writeText(window.location.href)
                                alert('Link copied to clipboard!')
                                setShowShareDialog(null)
                              }}
                            >
                              <img src="/copy.svg" alt="Copy" width="24" height="24" />
                              Copy Link
                            </button>
                            <button 
                              className="share-option-btn"
                              onClick={() => {
                                const text = `${post.author}: ${post.text || post.content}\n${window.location.href}`
                                navigator.clipboard.writeText(text)
                                alert('Post text copied to clipboard!')
                                setShowShareDialog(null)
                              }}
                            >
                              <img src="/copy.svg" alt="Copy" width="24" height="24" />
                              Share via Message
                            </button>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                  </article>
                )
              })}
            </div>
          </main>
          <aside className="dashboard-right-sidebar">
            <div className="recommended-users-section">
              <h3 className="recommended-users-title">People you may know</h3>
              <div className="recommended-users-list">
                {recommendedUsers.slice(0, 5).map(user => {
                  const isFollowing = followingList.some(f => f.email === user.email)
                  return (
                    <div key={user.id} className="recommended-user-card">
                      <div className="recommended-user-header">
                        <img 
                          src={user.avatar} 
                          alt={`${user.name} ${user.surname}`} 
                          className="recommended-user-avatar"
                        />
                        <div className="recommended-user-info">
                          <div className="recommended-user-name">
                            {user.name} {user.surname}
                          </div>
                          <div className="recommended-user-group">{user.groupId}</div>
                          {user.mutualConnections > 0 ? (
                            <div className="recommended-user-mutual">
                              {user.mutualConnections} mutual follower{user.mutualConnections !== 1 ? 's' : ''}
                            </div>
                          ) : (
                            <div className="recommended-user-mutual" style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                              New to your network
        </div>
        )}
                        </div>
                      </div>
                      <button 
                        className={`recommended-user-action-btn ${isFollowing ? 'following' : ''}`}
                        onClick={() => {
                          if (isFollowing) {
                            if (window.confirm(`Unfollow ${user.name} ${user.surname}?`)) {
                              setFollowingList(followingList.filter(u => u.id !== user.id))
                              setProfileFollowing(profileFollowing - 1)
                              alert(`You have unfollowed ${user.name} ${user.surname}.`)
                            }
                          } else {
                            if (window.confirm(`Follow ${user.name} ${user.surname}?`)) {
                              setFollowingList([...followingList, user])
                              setProfileFollowing(profileFollowing + 1)
                              alert(`You are now following ${user.name} ${user.surname}.`)
                            }
                          }
                        }}
                      >
                        {isFollowing ? (
                          <>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                              <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" fill="currentColor"/>
                            </svg>
                            Following
                          </>
                        ) : (
                          <>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                              <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" fill="currentColor"/>
                            </svg>
                            Follow
                          </>
                        )}
                      </button>
                    </div>
                  )
                })}
              </div>
              <button className="recommended-users-show-more" onClick={() => alert('Show more recommended users')}>
                Show more
              </button>
            </div>
          </aside>
        </div>
        )}
      </div>
    )
  }

  // Render Delete Account Verification Page
  if (currentPage === PAGES.DELETE_ACCOUNT_VERIFY) {
    const urlParams = new URLSearchParams(window.location.search)
    const urlToken = urlParams.get('deleteAccount')
    const storedToken = localStorage.getItem('deleteAccountToken')
    const storedEmail = localStorage.getItem('deleteAccountEmail')
    const isValidToken = urlToken && storedToken && urlToken === storedToken && storedEmail === accountData.email
    
    return (
      <div className="app">
        <header className="header">
          <div className="header-content">
            <div className="logo-container">
              <img src="/Polytech_Logo.png" alt="NPUA Logo" className="logo-image" />
            </div>
            <h1 className="site-name">NPUAverse.am</h1>
          </div>
        </header>
        <main className="main-content">
          <div className="login-card">
            <h2 className="login-title">Delete Account</h2>
            {!isValidToken && !deleteAccountEmailSent ? (
              <div className="login-form">
                <p className="forgot-password-description" style={{ textAlign: 'center', color: '#d32f2f' }}>
                  Invalid or expired verification link. Please request a new deletion link from your account settings.
                </p>
                <button 
                  className="signin-button"
                  onClick={() => {
                    setCurrentPage(PAGES.DASHBOARD)
                    setActiveNav('settings')
                    setSelectedSetting('security')
                    setSecuritySubPage(null)
                  }}
                >
                  Go to Settings
                </button>
                <div className="signup-link">
                  <a 
                    href="#" 
                    className="signup-text" 
                    onClick={(e) => { 
                      e.preventDefault()
                      setCurrentPage(PAGES.SIGNIN)
                    }}
                  >
                    Back to Sign In
                  </a>
                </div>
              </div>
            ) : isValidToken ? (
              <div className="login-form">
                <p className="forgot-password-description">
                  You are about to permanently delete your account. This action cannot be undone.
                </p>
                <p className="forgot-password-description" style={{ marginTop: '1rem' }}>
                  All your data, posts, messages, and account information will be permanently removed.
                </p>
                <div style={{ 
                  padding: '1rem', 
                  marginBottom: '1.5rem', 
                  backgroundColor: '#ffebee', 
                  borderRadius: '8px', 
                  border: '1px solid #d32f2f'
                }}>
                  <p style={{ margin: 0, fontSize: '0.875rem', color: '#c62828', textAlign: 'center' }}>
                    <strong>Warning:</strong> This action is irreversible!
                  </p>
                </div>
                <button 
                  className="signin-button"
                  style={{ backgroundColor: '#d32f2f' }}
                  onClick={() => {
                    if (confirm('Are you absolutely sure you want to delete your account? This cannot be undone.')) {
                      handleDeleteAccount()
                    }
                  }}
                >
                  Confirm Account Deletion
                </button>
                <button 
                  className="signin-button"
                  style={{ 
                    backgroundColor: 'transparent', 
                    color: 'var(--text-primary)', 
                    border: '1px solid var(--border-color)',
                    marginTop: '0.5rem'
                  }}
                  onClick={() => {
                    setCurrentPage(PAGES.DASHBOARD)
                    setActiveNav('settings')
                    setSelectedSetting('security')
                    setSecuritySubPage(null)
                    setDeleteAccountToken(null)
                    setDeleteAccountEmailSent(false)
                    localStorage.removeItem('deleteAccountToken')
                    localStorage.removeItem('deleteAccountEmail')
                  }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="login-form">
                <p className="forgot-password-description">
                  A verification link has been sent to <strong>{accountData.email}</strong>.
                </p>
                <p className="forgot-password-description" style={{ marginTop: '1rem' }}>
                  Please check your email and click the verification link to confirm account deletion.
                </p>
                {deleteAccountToken && (
                  <div style={{ 
                    padding: '1rem', 
                    marginBottom: '1rem', 
                    backgroundColor: '#E3F2FD', 
                    borderRadius: '8px', 
                    textAlign: 'center',
                    border: '1px solid #00357A'
                  }}>
                    <p style={{ margin: 0, fontSize: '0.875rem', color: '#666' }}>
                      <strong>Development Mode:</strong> Your verification link:
                    </p>
                    <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.875rem', wordBreak: 'break-all' }}>
                      <a 
                        href={`?deleteAccount=${deleteAccountToken}`}
                        style={{ color: '#00357A', textDecoration: 'underline' }}
                        onClick={(e) => {
                          e.preventDefault()
                          window.location.href = `?deleteAccount=${deleteAccountToken}`
                        }}
                      >
                        {window.location.origin}?deleteAccount={deleteAccountToken}
                      </a>
                    </p>
                  </div>
                )}
                <button 
                  className="signin-button"
                  onClick={() => {
                    setCurrentPage(PAGES.DASHBOARD)
                    setActiveNav('settings')
                    setSelectedSetting('security')
                    setSecuritySubPage(null)
                  }}
                >
                  Back to Settings
                </button>
                <div className="signup-link">
                  <a 
                    href="#" 
                    className="signup-text" 
                    onClick={(e) => { 
                      e.preventDefault()
                      setCurrentPage(PAGES.SIGNIN)
                    }}
                  >
                    Sign In
                  </a>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    )
  }

  // Render Call Page
  if (currentPage === PAGES.CALL || currentPage === PAGES.VIDEO_CALL) {
    const isVideoCall = currentPage === PAGES.VIDEO_CALL
    
    // Safety check: redirect to messages if no recipient
    if (!callRecipient) {
      setCurrentPage(PAGES.DASHBOARD)
      setActiveNav('messages')
      return null
    }
    
    return (
      <div className={`call-page ${isVideoCall ? 'video-call-page' : 'audio-call-page'}`}>
        <div className="call-container">
          {/* Header with back button */}
          <div className="call-header">
            <button 
              className="call-back-btn"
              onClick={() => {
                setCurrentPage(PAGES.DASHBOARD)
                setActiveNav('messages')
                setCallStatus('ended')
              }}
              aria-label="Back to messages"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path d="M19 12H5M5 12L12 19M5 12L12 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            <div className="call-header-info">
              <span className="call-type-label">{isVideoCall ? 'Video Call' : 'Call'}</span>
              {callRecipient && (
                <span className="call-recipient-name">{callRecipient.name}</span>
              )}
            </div>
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
                        {callRecipient.avatar === '#00357A' ? (
                          <img 
                            src="/Polytech_Logo.png" 
                            alt={`${callRecipient.name} avatar`} 
                            className="call-avatar-img" 
                          />
                        ) : (
                          <svg width="200" height="200" viewBox="0 0 200 200" fill="none">
                            <circle cx="100" cy="100" r="100" fill={callRecipient.avatar}/>
                            <path d="M100 60C87.85 60 78 69.85 78 82C78 94.15 87.85 104 100 104C112.15 104 122 94.15 122 82C122 69.85 112.15 60 100 60Z" fill="#FFFFFF"/>
                            <path d="M100 110C83.35 110 60 113.35 60 133.35V140H140V133.35C140 113.35 116.65 110 100 110Z" fill="#FFFFFF"/>
                          </svg>
                        )}
                      </div>
                      {callStatus === 'connected' && (
                        <div className="call-status-overlay">
                          <div className="call-status-text">Connected</div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {/* Small self view for video call */}
                <div className="call-video-self">
                  <div className="call-video-avatar-small">
                    <img src={profilePhoto} alt="You" className="call-avatar-img" />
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
                      {callRecipient.avatar === '#00357A' ? (
                        <img 
                          src="/Polytech_Logo.png" 
                          alt={`${callRecipient.name} avatar`} 
                          className="call-avatar-img" 
                        />
                      ) : (
                        <svg width="200" height="200" viewBox="0 0 200 200" fill="none">
                          <circle cx="100" cy="100" r="100" fill={callRecipient.avatar}/>
                          <path d="M100 60C87.85 60 78 69.85 78 82C78 94.15 87.85 104 100 104C112.15 104 122 94.15 122 82C122 69.85 112.15 60 100 60Z" fill="#FFFFFF"/>
                          <path d="M100 110C83.35 110 60 113.35 60 133.35V140H140V133.35C140 113.35 116.65 110 100 110Z" fill="#FFFFFF"/>
                        </svg>
                      )}
                    </div>
                    {callStatus === 'ringing' && (
                      <div className="call-ringing-animation"></div>
                    )}
                  </div>
                )}
                <div className="call-info">
                  {callRecipient && (
                    <>
                      <h2 className="call-name">{callRecipient.name}</h2>
                      <p className="call-status-text">
                        {callStatus === 'ringing' ? 'Calling...' : callStatus === 'connected' ? 'Connected' : 'Call ended'}
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Call controls */}
            <div className="call-controls">
              <button 
                className="call-control-btn mute-btn"
                aria-label={isMicMuted ? 'Unmute' : 'Mute'}
                onClick={() => setIsMicMuted(!isMicMuted)}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}
              >
                <img 
                  src="/circle-microphone.svg" 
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
                      pointerEvents: 'none'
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
                  className="call-control-btn video-btn"
                  aria-label="Turn off camera"
                  onClick={() => alert('Video toggled')}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style={{ display: 'block' }}>
                    <path d="M21 6.5L17 10.5V7C17 5.9 16.1 5 15 5H5C3.9 5 3 5.9 3 7V17C3 18.1 3.9 19 5 19H15C16.1 19 17 18.1 17 17V13.5L21 17.5V6.5ZM15 17H5V7H15V17Z" fill="currentColor"/>
                  </svg>
                </button>
              )}

              <button 
                className="call-control-btn speaker-btn"
                aria-label="Speaker"
                onClick={() => alert('Speaker toggled')}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style={{ display: 'block' }}>
                  <path d="M3 9V15H7L12 20V4L7 9H3ZM16.5 12C16.5 10.23 15.5 8.71 14 7.97V16C15.5 15.29 16.5 13.77 16.5 12ZM14 3.23V5.29C16.89 6.15 19 8.83 19 12C19 15.17 16.89 17.85 14 18.71V20.77C18.01 19.86 21 16.28 21 12C21 7.72 18.01 4.14 14 3.23Z" fill="currentColor"/>
                </svg>
              </button>

              <button 
                className="call-control-btn end-call-btn"
                aria-label="End call"
                onClick={() => {
                  setCallStatus('ended')
                  setTimeout(() => {
                    setCurrentPage(PAGES.DASHBOARD)
                    setActiveNav('messages')
                  }, 500)
                }}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <img src="/phone-hang.svg" alt="End call" width="24" height="24" style={{ display: 'block', filter: 'brightness(0) invert(1)' }} />
              </button>

              {callStatus === 'ringing' && (
                <button 
                  className="call-control-btn accept-btn"
                  aria-label="Accept call"
                  onClick={() => setCallStatus('connected')}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style={{ display: 'block' }}>
                    <path d="M20.01 15.38C18.78 15.38 17.59 15.18 16.48 14.82C16.13 14.7 15.74 14.79 15.47 15.06L13.9 17.03C11.07 15.68 8.42 13.13 7.01 10.2L8.96 8.54C9.23 8.26 9.31 7.87 9.2 7.52C8.84 6.41 8.64 5.22 8.64 3.99C8.64 3.45 8.19 3 7.65 3H4.19C3.65 3 3 3.24 3 3.99C3 13.28 10.73 21 20.01 21C20.76 21 21 20.37 21 19.83V16.37C21 15.83 20.55 15.38 20.01 15.38Z" fill="currentColor"/>
                  </svg>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Render Forgot Password Page
  if (currentPage === PAGES.FORGOT_PASSWORD) {
    return (
      <div className="app">
        <header className="header">
          <div className="header-content">
            <div className="logo-container">
              <img src="/Polytech_Logo.png" alt="NPUA Logo" className="logo-image" />
            </div>
            <h1 className="site-name">NPUAverse.am</h1>
          </div>
        </header>
        <main className="main-content">
          <div className="login-card">
            <h2 className="login-title">Reset Password</h2>
            {forgotPasswordStep === 1 && (
              <form onSubmit={handleForgotPasswordEmail} className="login-form">
                <p className="forgot-password-description">
                  Enter your email address and we'll send you a verification code to reset your password.
                </p>
                <div className="input-group">
                  <input 
                    type="email" 
                    id="forgot-email" 
                    placeholder={`youremail${POLYTECH_EMAIL_DOMAIN}`} 
                    value={forgotPasswordEmail}
                    onChange={(e) => { 
                      setForgotPasswordEmail(e.target.value)
                      if (forgotPasswordErrors.email) {
                        setForgotPasswordErrors(prev => ({ 
                          ...prev, 
                          email: validateEmail(e.target.value) 
                        }))
                      }
                    }}
                    onBlur={() => setForgotPasswordErrors(prev => ({ 
                      ...prev, 
                      email: validateEmail(forgotPasswordEmail) 
                    }))}
                    className={`input-field ${forgotPasswordErrors.email ? 'error' : ''}`} 
                    required
                    aria-invalid={!!forgotPasswordErrors.email}
                    aria-describedby={forgotPasswordErrors.email ? 'forgot-email-error' : undefined}
                  />
                  {forgotPasswordErrors.email && (
                    <span id="forgot-email-error" className="error-message" role="alert">
                      {forgotPasswordErrors.email}
                    </span>
                  )}
                </div>
                <button type="submit" className="signin-button">Send Verification Code</button>
                <div className="signup-link">
                  Remember your password?{' '}
                  <a 
                    href="#" 
                    className="signup-text" 
                    onClick={(e) => { 
                      e.preventDefault()
                      setCurrentPage(PAGES.SIGNIN)
                    }}
                  >
                    Sign in
                  </a>
                </div>
              </form>
            )}
            {forgotPasswordStep === 2 && (
              <form onSubmit={handleCodeVerification} className="login-form">
                <p className="forgot-password-description">
                  We've sent a {VERIFICATION_CODE_LENGTH}-digit verification code to{' '}
                  <strong>{forgotPasswordEmail}</strong>. Please enter it below.
                </p>
                {generatedCode && (
                  <div style={{ 
                    padding: '1rem', 
                    marginBottom: '1rem', 
                    backgroundColor: '#E3F2FD', 
                    borderRadius: '8px', 
                    textAlign: 'center',
                    border: '1px solid #00357A'
                  }}>
                    <p style={{ margin: 0, fontSize: '0.875rem', color: '#666' }}>
                      <strong>Development Mode:</strong> Your verification code is{' '}
                      <strong style={{ fontSize: '1.25rem', color: '#00357A' }}>{generatedCode}</strong>
                    </p>
                  </div>
                )}
                <div className="input-group">
                  <div className="verification-code-container">
                    {verificationCode.map((digit, index) => (
                      <input 
                        key={index} 
                        id={`code-${index}`} 
                        type="text" 
                        inputMode="numeric" 
                        pattern="[0-9]*" 
                        maxLength={1} 
                        value={digit}
                        onChange={(e) => handleCodeInput(index, e.target.value)} 
                        onKeyDown={(e) => handleCodeKeyDown(index, e)}
                        onPaste={(e) => { 
                          e.preventDefault()
                          const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, VERIFICATION_CODE_LENGTH)
                          if (pastedData.length === VERIFICATION_CODE_LENGTH) {
                            handleCodeInput(0, pastedData)
                          }
                        }}
                        className={`verification-code-input ${forgotPasswordErrors.code ? 'error' : ''}`} 
                        autoFocus={index === 0}
                        aria-label={`Digit ${index + 1} of ${VERIFICATION_CODE_LENGTH}`}
                        aria-invalid={!!forgotPasswordErrors.code}
                      />
                    ))}
                  </div>
                  {forgotPasswordErrors.code && (
                    <span className="error-message" role="alert">
                      {forgotPasswordErrors.code}
                    </span>
                  )}
                  <p className="code-hint">Enter the 4-digit code sent to your email</p>
                </div>
                <button type="submit" className="signin-button">Verify Code</button>
                <div className="signup-link">
                  <a 
                    href="#" 
                    className="signup-text" 
                    onClick={(e) => { 
                      e.preventDefault()
                      setForgotPasswordStep(1)
                    }}
                  >
                    Back to email
                  </a>
                </div>
              </form>
            )}
            {forgotPasswordStep === 3 && (
              <form onSubmit={handleNewPasswordSubmit} className="login-form">
                <p className="forgot-password-description">
                  Create a new password for your account.
                </p>
                <PasswordInput 
                  value={newPassword} 
                  onChange={(e) => { 
                    setNewPassword(e.target.value)
                    if (forgotPasswordErrors.password) {
                      setForgotPasswordErrors(prev => ({ 
                        ...prev, 
                        password: validatePassword(e.target.value) 
                      }))
                    }
                  }}
                  onBlur={() => setForgotPasswordErrors(prev => ({ 
                    ...prev, 
                    password: validatePassword(newPassword) 
                  }))}
                  error={forgotPasswordErrors.password} 
                  placeholder="New Password" 
                  show={showNewPassword} 
                  onToggle={() => setShowNewPassword(!showNewPassword)} 
                  id="new-password" 
                />
                <PasswordInput 
                  value={confirmNewPassword} 
                  onChange={(e) => { 
                    const value = e.target.value
                    setConfirmNewPassword(value)
                    if (forgotPasswordErrors.confirmPassword) {
                      setForgotPasswordErrors(prev => ({ 
                        ...prev, 
                        confirmPassword: newPassword !== value 
                          ? VALIDATION_MESSAGES.PASSWORDS_MISMATCH 
                          : '' 
                      }))
                    }
                  }}
                  onBlur={() => setForgotPasswordErrors(prev => ({ 
                    ...prev, 
                    confirmPassword: !confirmNewPassword 
                      ? VALIDATION_MESSAGES.CONFIRM_PASSWORD_REQUIRED
                      : newPassword !== confirmNewPassword 
                        ? VALIDATION_MESSAGES.PASSWORDS_MISMATCH 
                        : '' 
                  }))}
                  error={forgotPasswordErrors.confirmPassword} 
                  placeholder="Confirm New Password" 
                  show={showConfirmNewPassword} 
                  onToggle={() => setShowConfirmNewPassword(!showConfirmNewPassword)} 
                  id="confirm-new-password" 
                />
                <button type="submit" className="signin-button">Reset Password</button>
                <div className="signup-link">
                  <a 
                    href="#" 
                    className="signup-text" 
                    onClick={(e) => { 
                      e.preventDefault()
                      setForgotPasswordStep(2)
                    }}
                  >
                    Back to verification
                  </a>
                </div>
              </form>
            )}
          </div>
        </main>
      </div>
    )
  }

  // Render Sign In / Sign Up Page
  return (
    <div className="app">
      <header className="header">
        <div className="header-content">
          <div className="logo-container">
            <img src="/Polytech_Logo.png" alt="NPUA Logo" className="logo-image" />
          </div>
          <h1 className="site-name">NPUAverse.am</h1>
        </div>
      </header>
      <main className="main-content">
        <div className="login-card">
          {currentPage === PAGES.SIGNIN ? (
            <>
              <h2 className="login-title">Sign in</h2>
              <div className="profile-icons" role="radiogroup" aria-label="Select user type">
                {USER_TYPES.map(type => (
                  <button 
                    key={type} 
                    type="button" 
                    className={`profile-icon-toggle ${userType === type ? 'active' : ''}`}
                    onClick={() => setUserType(type)} 
                    aria-label={type}
                    role="radio"
                    aria-checked={userType === type}
                  >
                    <div className="profile-icon-image-wrapper">
                      <img src={type === 'admin' ? '/costumer-service.png' : `/${type}.png`} alt={type} className="profile-icon-image" />
                    </div>
                    <span className="icon-label">
                      {type.charAt(0).toUpperCase() + type.slice(1)}
                    </span>
                  </button>
                ))}
              </div>
              <form onSubmit={handleSignIn} className="login-form">
                <div className="input-group">
                  <input 
                    type="email" 
                    id="email" 
                    placeholder={`youremail${POLYTECH_EMAIL_DOMAIN}`} 
                    value={email}
                    onChange={(e) => { 
                      setEmail(e.target.value)
                      if (signInErrors.email) {
                        setSignInErrors(prev => ({ 
                          ...prev, 
                          email: validateEmail(e.target.value) 
                        }))
                      }
                    }}
                    onBlur={() => setSignInErrors(prev => ({ 
                      ...prev, 
                      email: validateEmail(email) 
                    }))}
                    className={`input-field ${signInErrors.email ? 'error' : ''}`} 
                    required
                    aria-invalid={!!signInErrors.email}
                    aria-describedby={signInErrors.email ? 'email-error' : undefined}
                  />
                  {signInErrors.email && (
                    <span id="email-error" className="error-message" role="alert">
                      {signInErrors.email}
                    </span>
                  )}
                </div>
                <PasswordInput 
                  value={password} 
                  onChange={(e) => { 
                    setPassword(e.target.value)
                    if (signInErrors.password) {
                      setSignInErrors(prev => ({ 
                        ...prev, 
                        password: validatePassword(e.target.value) 
                      }))
                    }
                  }}
                  onBlur={() => setSignInErrors(prev => ({ 
                    ...prev, 
                    password: validatePassword(password) 
                  }))}
                  error={signInErrors.password} 
                  placeholder="Password" 
                  show={showPassword} 
                  onToggle={() => setShowPassword(!showPassword)} 
                  id="password" 
                />
                <div className="forgot-password">
                  <a 
                    href="#" 
                    className="forgot-link" 
                    onClick={(e) => { 
                      e.preventDefault()
                      setCurrentPage(PAGES.FORGOT_PASSWORD)
                    }}
                  >
                    Forgot password?
                  </a>
                </div>
                <button type="submit" className="signin-button">Sign in</button>
                <div className="signup-link">
                  Don't have an account?{' '}
                  <a 
                    href="#" 
                    className="signup-text" 
                    onClick={(e) => { 
                      e.preventDefault()
                      setCurrentPage(PAGES.SIGNUP)
                    }}
                  >
                    Sign up
                  </a>
                </div>
              </form>
            </>
          ) : (
            <>
              <h2 className="login-title">Sign up</h2>
              <div className="profile-icons" role="radiogroup" aria-label="Select user type">
                {USER_TYPES.map(type => (
                  <button 
                    key={type} 
                    type="button" 
                    className={`profile-icon-toggle ${signUpUserType === type ? 'active' : ''}`}
                    onClick={() => {
                      setSignUpUserType(type)
                      setSignUpStep(1)
                      setSignUpData({ name: '', surname: '', email: '', password: '', confirmPassword: '' })
                      setSignUpEmailVerificationCode(['', '', '', ''])
                      setSignUpEmailVerified(false)
                    }} 
                    aria-label={type}
                    role="radio"
                    aria-checked={signUpUserType === type}
                  >
                    <div className="profile-icon-image-wrapper">
                      <img src={type === 'admin' ? '/costumer-service.png' : `/${type}.png`} alt={type} className="profile-icon-image" />
                    </div>
                    <span className="icon-label">
                      {type.charAt(0).toUpperCase() + type.slice(1)}
                    </span>
                  </button>
                ))}
              </div>
              <form onSubmit={handleSignUp} className="login-form">
                {signUpStep === 1 && (
                  <>
                <div className="input-group">
                  <input 
                    type="email" 
                    id="signup-email" 
                    placeholder={`youremail${POLYTECH_EMAIL_DOMAIN}`} 
                    value={signUpData.email}
                    onChange={(e) => { 
                      setSignUpData(prev => ({ ...prev, email: e.target.value }))
                      if (signUpErrors.email) {
                        setSignUpErrors(prev => ({ 
                          ...prev, 
                          email: validateEmail(e.target.value) 
                        }))
                      }
                    }}
                    onBlur={() => setSignUpErrors(prev => ({ 
                      ...prev, 
                      email: validateEmail(signUpData.email) 
                    }))}
                    className={`input-field ${signUpErrors.email ? 'error' : ''}`} 
                    required
                    aria-invalid={!!signUpErrors.email}
                    aria-describedby={signUpErrors.email ? 'signup-email-error' : undefined}
                  />
                  {signUpErrors.email && (
                    <span id="signup-email-error" className="error-message" role="alert">
                      {signUpErrors.email}
                    </span>
                  )}
                </div>
                    <button type="submit" className="signin-button">Verify Email</button>
                    <div className="signup-link">
                      Already have an account?{' '}
                      <a 
                        href="#" 
                        className="signup-text" 
                        onClick={(e) => { 
                            e.preventDefault()
                          setCurrentPage(PAGES.SIGNIN)
                        }}
                      >
                        Sign in
                      </a>
                      </div>
                  </>
                )}
                
                {signUpStep === 2 && (
                  <>
                    <p className="forgot-password-description">
                      We've sent a {VERIFICATION_CODE_LENGTH}-digit verification code to{' '}
                      <strong>{signUpData.email}</strong>. Please enter it below.
                    </p>
                    {generatedCode && (
                      <div style={{ 
                        padding: '1rem', 
                        marginBottom: '1rem', 
                        backgroundColor: '#E3F2FD', 
                        borderRadius: '8px', 
                        textAlign: 'center',
                        border: '1px solid #00357A'
                      }}>
                        <p style={{ margin: 0, fontSize: '0.875rem', color: '#666' }}>
                          <strong>Development Mode:</strong> Your verification code is{' '}
                          <strong style={{ fontSize: '1.25rem', color: '#00357A' }}>{generatedCode}</strong>
                        </p>
                  </div>
                )}
                    <div className="input-group">
                      <div className="verification-code-container">
                        {signUpEmailVerificationCode.map((digit, index) => (
                          <input
                            key={index}
                            type="text"
                            id={`signup-code-${index}`}
                            className={`verification-code-input ${signUpErrors.code ? 'error' : ''}`}
                            value={digit}
                            onChange={(e) => handleSignUpCodeInput(index, e.target.value)}
                            onKeyDown={(e) => handleSignUpCodeKeyDown(index, e)}
                            onPaste={(e) => { 
                              e.preventDefault()
                              const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, VERIFICATION_CODE_LENGTH)
                              if (pastedData.length === VERIFICATION_CODE_LENGTH) {
                                handleSignUpCodeInput(0, pastedData)
                              }
                            }}
                            maxLength={1}
                            inputMode="numeric"
                            pattern="[0-9]*"
                            autoFocus={index === 0}
                            aria-label={`Digit ${index + 1} of ${VERIFICATION_CODE_LENGTH}`}
                            aria-invalid={!!signUpErrors.code}
                          />
                          ))}
                        </div>
                      {signUpErrors.code && (
                        <span className="error-message" role="alert">
                          {signUpErrors.code}
                        </span>
                      )}
                      <p className="code-hint">Enter the 4-digit code sent to your email</p>
                    </div>
                    <button type="submit" className="signin-button">Verify Code</button>
                    <div className="signup-link">
                      <a 
                        href="#" 
                        className="signup-text" 
                        onClick={(e) => { 
                              e.preventDefault()
                          setSignUpStep(1)
                          setSignUpEmailVerificationCode(['', '', '', ''])
                          setSignUpErrors(prev => ({ ...prev, code: '' }))
                        }}
                      >
                        Back to email
                      </a>
                        </div>
                  </>
                )}
                
                {signUpStep === 3 && (
                  <>
                    <div className="input-group">
                              <input 
                        type="text" 
                        id="name" 
                        placeholder="Name" 
                        value={signUpData.name}
                        onChange={(e) => setSignUpData(prev => ({ 
                          ...prev, 
                          name: e.target.value 
                        }))} 
                        className="input-field" 
                        required
                        aria-label="First name"
                      />
                        </div>
                    <div className="input-group">
                      <input 
                        type="text" 
                        id="surname" 
                        placeholder="Surname" 
                        value={signUpData.surname}
                        onChange={(e) => setSignUpData(prev => ({ 
                          ...prev, 
                          surname: e.target.value 
                        }))} 
                        className="input-field" 
                        required
                        aria-label="Last name"
                      />
                      </div>
                <PasswordInput 
                  value={signUpData.password} 
                  onChange={(e) => { 
                    setSignUpData(prev => ({ ...prev, password: e.target.value }))
                    if (signUpErrors.password) {
                      setSignUpErrors(prev => ({ 
                        ...prev, 
                        password: validatePassword(e.target.value) 
                      }))
                    }
                  }}
                  onBlur={() => setSignUpErrors(prev => ({ 
                    ...prev, 
                    password: validatePassword(signUpData.password) 
                  }))}
                  error={signUpErrors.password} 
                  placeholder="Password" 
                  show={showSignUpPassword} 
                  onToggle={() => setShowSignUpPassword(!showSignUpPassword)} 
                  id="signup-password" 
                />
                <PasswordInput 
                  value={signUpData.confirmPassword} 
                  onChange={(e) => { 
                    setSignUpData(prev => ({ ...prev, confirmPassword: e.target.value }))
                    if (signUpErrors.confirmPassword) {
                      setSignUpErrors(prev => ({ 
                        ...prev, 
                        confirmPassword: signUpData.password !== e.target.value 
                          ? VALIDATION_MESSAGES.PASSWORDS_MISMATCH 
                          : '' 
                      }))
                    }
                  }}
                  onBlur={() => setSignUpErrors(prev => ({ 
                    ...prev, 
                    confirmPassword: !signUpData.confirmPassword 
                      ? VALIDATION_MESSAGES.CONFIRM_PASSWORD_REQUIRED
                      : signUpData.password !== signUpData.confirmPassword 
                        ? VALIDATION_MESSAGES.PASSWORDS_MISMATCH 
                        : '' 
                  }))}
                  error={signUpErrors.confirmPassword} 
                  placeholder="Confirm Password" 
                  show={showConfirmPassword} 
                  onToggle={() => setShowConfirmPassword(!showConfirmPassword)} 
                  id="confirm-password" 
                />
                <button type="submit" className="signin-button">Sign up</button>
                <div className="signup-link">
                  Already have an account?{' '}
                  <a 
                    href="#" 
                    className="signup-text" 
                    onClick={(e) => { 
                      e.preventDefault()
                      setCurrentPage(PAGES.SIGNIN)
                    }}
                  >
                    Sign in
                  </a>
                </div>
                  </>
                )}
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  )
}

export default App