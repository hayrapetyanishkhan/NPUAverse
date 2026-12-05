import { fetchChatSnapshot } from './features/chat/chat-sync.js'
import {
  enableBrowserPush,
  disableBrowserPush,
  closePushNotifications,
  browserPushEnabled,
} from './features/notifications/browser-push.js'
import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { PostComposer } from './PostFeatures.jsx'
import { ReportContentDialog } from './SocialFeatures.jsx'
import GroupChatDialog from './GroupChatDialog.jsx'
import PostCard from './PostCard.jsx'
import AdminAcademicSection from './AdminAcademicSection.jsx'
import { useFeedback } from './feedback-context.js'
import {
  CodeVerificationActions,
  AuthFooter,
  PasswordInput,
} from './features/account/AuthControls.jsx'
import {
  PASSWORD_POLICY_HINT,
  VERIFICATION_CODE_LENGTH,
  CODE_LIFETIME_SECONDS,
  POLYTECH_EMAIL_DOMAIN,
  VALIDATION_MESSAGES,
  validateEmail,
  validatePassword,
  validateNewPassword,
} from './features/account/validation.js'
import { ResourcePicker } from './features/resources/ResourcePicker.jsx'
import {
  isHttpUrl,
  RESOURCE_UPLOAD_TEXT,
  emptyUploadForm,
  buildLecturerViewerData,
  VIEWER_TEXT,
} from './features/resources/resource-form.js'
import { ShareToChatDialog, SharedPostCard } from './features/chat/SharedPosts.jsx'
import { ChatMediaViewer } from './features/chat/ChatMediaViewer.jsx'
import { chatMediaKind } from './features/chat/media-kind.js'
import { readAccountResponse, adminRequest, uploadProfilePhoto } from './api/account.js'
import { CallPreview } from './features/chat/CallPreview.jsx'
import './App.css'

// Constants
const PAGES = {
  SIGNIN: 'signin',
  SIGNUP: 'signup',
  CHOOSE_ROLE: 'chooserole',
  FORGOT_PASSWORD: 'forgotpassword',
  DASHBOARD: 'dashboard',
  DELETE_ACCOUNT_CONFIRM: 'deleteaccountconfirm',
  CALL: 'call',
  VIDEO_CALL: 'videocall',
}

const NAV_ITEMS = ['home', 'messages', 'library', 'notifications', 'settings']
const ADMIN_NAV_ITEMS = ['overview', 'users', 'reported_content', 'system_settings', 'settings']
const USER_TYPES = ['student', 'professor', 'admin']
const ADMIN_DEPARTMENT_LABEL = 'Support'
const CHAT_FILTERS = ['All', 'Unread', 'Groups', 'Archived']
const NOTIFICATION_FILTERS = ['All', 'Resources', 'Friends']
const SETTINGS_CATEGORIES = [
  { id: 'account', name: 'Account', icon: 'user' },
  { id: 'security', name: 'Security', icon: 'security' },
  { id: 'privacy', name: 'Privacy', icon: 'lock' },
  { id: 'notifications', name: 'Notifications', icon: 'bell' },
  { id: 'preferences', name: 'Preferences', icon: 'settings' },
  { id: 'help', name: 'Help', icon: 'interrogation' },
]
const DEFAULT_NOTIFICATION_SETTINGS = {
  connectionRequests: true,
  requestAccepted: true,
  mentionsOrTags: true,
  commentsOnPost: true,
  repliesToComment: true,
  taggedInPostOrComment: true,
  reactionsToPostOrComment: true,
  announcements: true,
  courseMaterialsAdded: true,
  lecturerUpdates: true,
  newMessages: true,
  addedToGroupChat: true,
  reactionsToMessage: true,
  removedFromChat: true,
  pushNotifications: false,
  quietHours: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '08:00',
}
const DEFAULT_PRIVACY_SETTINGS = { showOnlineStatus: true, showReadReceipts: true }
const DEFAULT_ADMIN_PREFERENCES = {
  language: 'en',
  notifications: true,
  dashboardLayout: 'default',
}
const DEFAULT_ADMIN_NOTIFICATION_SETTINGS = {
  pushNotifications: false,
  userReports: true,
  userRegistrations: false,
  contentModeration: true,
  quietHours: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '08:00',
}
const formatCallDuration = (totalSeconds) => {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const shortTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  return hours ? `${hours}:${shortTime}` : shortTime
}

const defaultProfilePhoto = (roles) => {
  const assigned = Array.isArray(roles) ? roles : [roles]
  if (assigned.includes('lecturer') || assigned.includes('professor'))
    return '/assets/images/professor.png'
  if (assigned.includes('student')) return '/assets/images/student.png'
  return '/assets/images/costumer-service.png'
}

const getNavIconPath = (nav) => {
  const iconMap = {
    messages: 'envelope',
    library: 'catalog-magazine',
    notifications: 'bell',
    settings: 'settings',
    home: 'home',
  }
  return iconMap[nav] || 'home'
}

function App() {
  const { notify, askConfirm } = useFeedback()
  // State Management
  const [currentPage, setCurrentPage] = useState(PAGES.SIGNIN)
  const [userType, setUserType] = useState(() => {
    const saved = localStorage.getItem('userType')
    return saved || USER_TYPES[0]
  })
  const [activeNav, setActiveNav] = useState('home')
  const [selectedChat, setSelectedChat] = useState(null)
  const [chatInfoOpen, setChatInfoOpen] = useState(false)
  const [chatInfoSection, setChatInfoSection] = useState('Media')
  const [chatMediaPreview, setChatMediaPreview] = useState(null)
  const closeChatMediaPreview = useCallback(() => setChatMediaPreview(null), [])
  const [chatFilter, setChatFilter] = useState('All')
  const [notificationFilter, setNotificationFilter] = useState('All')
  const [selectedSetting, setSelectedSetting] = useState('account')
  const [callRecipient, setCallRecipient] = useState(null) // chat object
  const [callStatus, setCallStatus] = useState('ready') // local demo preview
  const [isMicMuted, setIsMicMuted] = useState(false)
  const [isCameraOff, setIsCameraOff] = useState(false)
  const [isSpeakerOn, setIsSpeakerOn] = useState(true)
  const [callElapsed, setCallElapsed] = useState(0)
  const callStartedAtRef = useRef(null)
  const callEndingRef = useRef(false)
  useEffect(() => {
    if (callStatus !== 'connected') return
    const timer = window.setInterval(() => setCallElapsed((seconds) => seconds + 1), 1000)
    return () => window.clearInterval(timer)
  }, [callStatus])
  const endCall = async () => {
    if (callEndingRef.current) return
    callEndingRef.current = true
    setCallStatus('ended')

    if (callRecipient?.serverId) {
      const type = currentPage === PAGES.VIDEO_CALL ? 'video' : 'audio'
      const durationSeconds =
        callStatus === 'connected'
          ? Math.max(
              0,
              Math.min(
                86400,
                Math.round((Date.now() - (callStartedAtRef.current || Date.now())) / 1000),
              ),
            )
          : 0
      try {
        const response = await fetch(`/api/chats/${callRecipient.serverId}/calls`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type, durationSeconds }),
        })
        const data = await readAccountResponse(response)
        if (!response.ok) throw new Error(data.error || 'Could not save call history.')
        setChats((current) =>
          current.map((chat) =>
            chat.id === callRecipient.id
              ? {
                  ...chat,
                  messages: [...chat.messages, data.message],
                  lastMessage: `Outgoing ${type === 'video' ? 'Video' : 'Voice'} Call ended · ${formatCallDuration(durationSeconds)}`,
                  time: 'Just now',
                }
              : chat,
          ),
        )
      } catch (error) {
        notify(error.message, 'error')
      }
    }

    setSelectedChat(callRecipient?.id || null)
    setCurrentPage(PAGES.DASHBOARD)
    setActiveNav('messages')
    setCallRecipient(null)
    callStartedAtRef.current = null
  }
  const [messageInput, setMessageInput] = useState('')
  const messageFileInputRef = useRef(null)
  const [messageMedia, setMessageMedia] = useState(null)
  const [sendingMessage, setSendingMessage] = useState(false)
  const [chats, setChats] = useState([])
  const [groupDialog, setGroupDialog] = useState(null)
  const [reactionPickerMessageId, setReactionPickerMessageId] = useState(null)
  const [reactionBusy, setReactionBusy] = useState(false)
  const messagesEndRef = useRef(null)
  const messagesAreaRef = useRef(null)
  const pinnedChats = useMemo(
    () => new Set(chats.filter((chat) => chat.pinned).map((chat) => chat.id)),
    [chats],
  )
  const mutedChats = useMemo(
    () => new Set(chats.filter((chat) => chat.muted).map((chat) => chat.id)),
    [chats],
  )
  const [showChatMenu, setShowChatMenu] = useState(false)
  const chatMenuRef = useRef(null)
  const archivedChats = useMemo(
    () => new Set(chats.filter((chat) => chat.archived).map((chat) => chat.id)),
    [chats],
  )
  const [chatSearchQuery, setChatSearchQuery] = useState('')
  const [showSearchResults, setShowSearchResults] = useState(false)
  const [searchResults, setSearchResults] = useState([])
  const searchResultsRef = useRef(null)

  // Settings state
  const getDefaultAccountData = () => ({ name: '', surname: '', email: '', groupId: '', info: '' })
  const [accountData, setAccountData] = useState(getDefaultAccountData)
  const [savedProfile, setSavedProfile] = useState(null)
  const [profilePhoto, setProfilePhoto] = useState(() =>
    defaultProfilePhoto(localStorage.getItem('userType') || 'student'),
  )
  const [serverProfilePhoto, setServerProfilePhoto] = useState(profilePhoto)
  const [profilePhotoBusy, setProfilePhotoBusy] = useState(false)

  const fileInputRef = useRef(null)
  const handleProfilePhotoChange = useCallback(
    async (event) => {
      const file = event.target.files?.[0]
      event.target.value = ''
      if (!file) return
      if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.type)) {
        notify('Choose a JPG, PNG, GIF, or WebP image.')
        return
      }
      if (file.size > 5 * 1024 * 1024) {
        notify('Profile picture must be under 5 MB.')
        return
      }

      setProfilePhotoBusy(true)
      try {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result)
          reader.onerror = () => reject(new Error('Could not read this image.'))
          reader.readAsDataURL(file)
        })
        const avatarUrl = await uploadProfilePhoto(dataUrl)
        setProfilePhoto(avatarUrl)
        setServerProfilePhoto(avatarUrl)
        localStorage.removeItem('profilePhoto')
      } catch (error) {
        notify(error.message)
      } finally {
        setProfilePhotoBusy(false)
      }
    },
    [notify],
  )
  const [notificationSettings, setNotificationSettings] = useState(DEFAULT_NOTIFICATION_SETTINGS)
  const [privacySettings, setPrivacySettings] = useState(DEFAULT_PRIVACY_SETTINGS)
  const [preferences, setPreferences] = useState({ language: 'en' })

  const [securitySubPage, setSecuritySubPage] = useState(null)
  const [settingsCurrentPassword, setSettingsCurrentPassword] = useState('')
  const [settingsNewPassword, setSettingsNewPassword] = useState('')
  const [settingsConfirmPassword, setSettingsConfirmPassword] = useState('')
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPasswordSettings, setShowNewPasswordSettings] = useState(false)
  const [showConfirmPasswordSettings, setShowConfirmPasswordSettings] = useState(false)
  const [settingsPasswordError, setSettingsPasswordError] = useState('')
  const [blockedUsers, setBlockedUsers] = useState([])
  const [activeSessions, setActiveSessions] = useState([])
  const [settingsLoadedFor, setSettingsLoadedFor] = useState(null)

  // Profile State
  const [connectionsList, setConnectionsList] = useState([])
  const [incomingConnectionRequests, setIncomingConnectionRequests] = useState([])
  const [profileConnectionCount, setProfileConnectionCount] = useState(null)
  const [viewedProfile, setViewedProfile] = useState(null)
  const [connectionBusy, setConnectionBusy] = useState(false)
  const [showConnectionsModal, setShowConnectionsModal] = useState(false)
  const [viewingUserId, setViewingUserId] = useState(null)
  const [posts, setPosts] = useState([])
  const [openComments, setOpenComments] = useState(new Set()) // Track which posts have comments open
  const [openPostMenu, setOpenPostMenu] = useState(null) // Track which post menu is open
  const [showShareDialog, setShowShareDialog] = useState(null) // Track which post share dialog is open
  const [reportPostId, setReportPostId] = useState(null)
  const [copiedPostId, setCopiedPostId] = useState(null)
  const [profileTab, setProfileTab] = useState('posts') // 'posts', 'activity', or 'saved'
  const [viewedActivityPosts, setViewedActivityPosts] = useState([])
  const [viewedActivityLoading, setViewedActivityLoading] = useState(false)
  useEffect(() => {
    if (viewingUserId) setProfileTab('posts')
    setViewedActivityPosts([])
  }, [viewingUserId])
  useEffect(() => {
    if (!viewingUserId || profileTab !== 'activity' || activeNav !== 'profile') return
    let active = true
    setViewedActivityLoading(true)
    fetch(`/api/connections/profile/${viewingUserId}/activity`, { credentials: 'same-origin' })
      .then(async (response) => {
        const data = await readAccountResponse(response)
        if (!response.ok) throw new Error(data.error || 'Could not load activity.')
        return data.posts
      })
      .then((activityPosts) => {
        if (!active) return
        setViewedActivityPosts(activityPosts)
        setPosts((current) => [
          ...current,
          ...activityPosts.filter((item) => !current.some((post) => post.id === item.id)),
        ])
      })
      .catch((error) => {
        if (active) notify(error.message, 'error')
      })
      .finally(() => {
        if (active) setViewedActivityLoading(false)
      })
    return () => {
      active = false
    }
  }, [viewingUserId, profileTab, activeNav, notify])
  const [commentedPosts, setCommentedPosts] = useState(new Set()) // Track posts user commented on
  const [savedPosts, setSavedPosts] = useState(new Set()) // Track saved post IDs
  const [postInteractionTimestamps, setPostInteractionTimestamps] = useState({}) // Track last interaction time for each post

  // Post Creation State
  const [showPostModal, setShowPostModal] = useState(false)
  const [postComposerType, setPostComposerType] = useState('post')
  const openPostComposer = (type = 'post') => {
    setPostComposerType(type)
    setShowPostModal(true)
  }
  const [signedInUserId, setSignedInUserId] = useState(null)
  const [serverNotifications, setServerNotifications] = useState([])
  const [pushOnDevice, setPushOnDevice] = useState(false)
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0)
  const [focusedPostId, setFocusedPostId] = useState(null)
  const focusedNotificationPost = useRef(null)

  useEffect(() => {
    if (!signedInUserId || currentPage !== PAGES.DASHBOARD) return
    let active = true
    const syncNotices = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const response = await fetch('/api/notifications')
        if (!response.ok || !active) return
        const { notifications, unreadCount } = await response.json()
        if (!active) return
        if (activeNav === 'notifications' && userType !== 'admin' && unreadCount > 0) {
          const marked = await fetch('/api/notifications/read-all', { method: 'POST' })
          if (!active) return
          if (marked.ok) {
            setServerNotifications(notifications.map((item) => ({ ...item, isRead: true })))
            setUnreadNotificationCount(0)
            return
          }
        }
        setServerNotifications(notifications)
        setUnreadNotificationCount(unreadCount)
      } catch {
        // Retry on the next refresh.
      }
    }
    syncNotices()
    const timer = window.setInterval(syncNotices, 6000)
    window.addEventListener('focus', syncNotices)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', syncNotices)
    }
  }, [signedInUserId, currentPage, activeNav, userType])

  const [recommendedUsers, setRecommendedUsers] = useState([])
  const [recommendationLimit, setRecommendationLimit] = useState(5)
  const [mainSearchQuery, setMainSearchQuery] = useState('')
  const [mainSearchResults, setMainSearchResults] = useState([])
  const [mainSearchOpen, setMainSearchOpen] = useState(false)
  const [mainSearchSubmitted, setMainSearchSubmitted] = useState(false)
  const [mainSearchLoading, setMainSearchLoading] = useState(false)
  const [mainSearchError, setMainSearchError] = useState('')
  const mainSearchRef = useRef(null)

  const openPublicProfile = useCallback((person) => {
    setViewedProfile({ ...person, id: person.id })
    setViewingUserId(person.id)
    setProfileTab('posts')
    setActiveNav('profile')
    setMainSearchOpen(false)
    setMainSearchQuery('')
    setMainSearchResults([])
  }, [])

  const searchPublicPeople = useCallback(async (query, signal) => {
    const response = await fetch(`/api/people/search?q=${encodeURIComponent(query)}`, {
      credentials: 'same-origin',
      signal,
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Could not search people.')
    return data.people
  }, [])

  useEffect(() => {
    const query = mainSearchQuery.trim()
    if (!query || currentPage !== PAGES.DASHBOARD || userType === 'admin') return

    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setMainSearchLoading(true)
      searchPublicPeople(query, controller.signal)
        .then((people) => {
          setMainSearchResults(people)
          setMainSearchError('')
        })
        .catch((error) => {
          if (error.name !== 'AbortError') setMainSearchError(error.message)
        })
        .finally(() => {
          if (!controller.signal.aborted) setMainSearchLoading(false)
        })
    }, 180)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [mainSearchQuery, currentPage, userType, searchPublicPeople])

  useEffect(() => {
    if (!mainSearchOpen) return
    const closeOutside = (event) => {
      if (!mainSearchRef.current?.contains(event.target)) setMainSearchOpen(false)
    }
    document.addEventListener('mousedown', closeOutside)
    return () => document.removeEventListener('mousedown', closeOutside)
  }, [mainSearchOpen])

  const refreshConnections = useCallback(async () => {
    if (!signedInUserId) return
    const [overviewResponse, profileResponse] = await Promise.all([
      fetch('/api/connections/overview', { credentials: 'same-origin' }),
      viewingUserId
        ? fetch(`/api/connections/profile/${viewingUserId}`, { credentials: 'same-origin' })
        : Promise.resolve(null),
    ])
    if (overviewResponse.ok) {
      const overview = await overviewResponse.json()
      setConnectionsList(overview.connections)
      setIncomingConnectionRequests(overview.incomingRequests)
      setProfileConnectionCount(overview.connectionCount)
    }
    if (profileResponse?.ok) {
      const data = await profileResponse.json()
      setViewedProfile(data.profile)
    } else if (profileResponse?.status === 404) {
      setViewedProfile(null)
      setViewingUserId(null)
      setActiveNav('messages')
    }
  }, [signedInUserId, viewingUserId])

  useEffect(() => {
    if (currentPage !== PAGES.DASHBOARD || activeNav !== 'profile' || connectionBusy) return
    const update = () => refreshConnections().catch(() => {})
    update()
    window.addEventListener('focus', update)
    const timer = window.setInterval(update, 3000)
    return () => {
      window.removeEventListener('focus', update)
      window.clearInterval(timer)
    }
  }, [currentPage, activeNav, connectionBusy, refreshConnections])

  const handleConnectionAction = async (personId, state, connectionId) => {
    if (connectionBusy) return
    if (
      state === 'connected' &&
      !(await askConfirm('Remove this connection?', { label: 'Remove' }))
    )
      return
    setConnectionBusy(true)
    try {
      const path =
        state === 'connected'
          ? `/api/connections/users/${personId}`
          : state === 'request_sent'
            ? `/api/connections/requests/${connectionId}`
            : state === 'accept_request'
              ? `/api/connections/${connectionId}/accept`
              : '/api/connections/requests'
      const response = await fetch(path, {
        method: state === 'connected' || state === 'request_sent' ? 'DELETE' : 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        ...(state === 'connect' ? { body: JSON.stringify({ targetUserId: personId }) } : {}),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not update connection.')
      if (state === 'connected') {
        setConnectionsList((current) => current.filter((person) => person.id !== personId))
        setProfileConnectionCount((current) => (current === null ? null : Math.max(0, current - 1)))
      } else if (state === 'accept_request') {
        setIncomingConnectionRequests((current) =>
          current.filter((person) => person.id !== personId),
        )
        setProfileConnectionCount((current) => (current === null ? null : current + 1))
      }
      setRecommendedUsers((current) =>
        current.map((person) =>
          person.id === personId
            ? { ...person, connectionState: data.state, connectionId: data.connectionId || null }
            : person,
        ),
      )
      if (viewingUserId === personId) {
        setViewedProfile((current) =>
          current
            ? {
                ...current,
                connectionState: data.state,
                connectionId: data.connectionId || null,
                connectionCount:
                  state === 'connected'
                    ? Math.max(0, current.connectionCount - 1)
                    : state === 'accept_request'
                      ? current.connectionCount + 1
                      : current.connectionCount,
              }
            : current,
        )
      }
      await refreshConnections()
    } catch (error) {
      notify(error.message)
    } finally {
      setConnectionBusy(false)
    }
  }

  // Library/Resources State
  const [selectedSubject, setSelectedSubject] = useState('')
  const [selectedGroup, setSelectedGroup] = useState('')
  useEffect(() => {
    setSelectedSubject('')
    setSelectedGroup('')
  }, [userType, signedInUserId])
  const [resourceFilter, setResourceFilter] = useState('all') // 'all', 'my-resources', 'pending'
  const [showUploadForm, setShowUploadForm] = useState(false)
  const [editResourceId, setEditResourceId] = useState(null)
  const [uploadFormData, setUploadFormData] = useState(emptyUploadForm)
  const resourceFileInputRefs = useRef([])
  const [resourceSaveBusy, setResourceSaveBusy] = useState(false)
  const [lecturerAssignments, setLecturerAssignments] = useState([])
  const [studentAssignments, setStudentAssignments] = useState([])
  const [resourceOwnerUserId, setResourceOwnerUserId] = useState(null)
  const resourceUploadT = (key) =>
    (RESOURCE_UPLOAD_TEXT[preferences.language] || RESOURCE_UPLOAD_TEXT.en)[key]
  const closeUploadForm = () => {
    setShowUploadForm(false)
    setEditResourceId(null)
    setUploadFormData(emptyUploadForm())
  }
  const editResource = (resource) => {
    setEditResourceId(resource.id)
    setUploadFormData({
      subject: resource.subject,
      title: resource.title,
      description: resource.description || '',
      groups: resource.groups,
      urls: resource.urls.length
        ? resource.urls
        : ['youtube', 'link'].includes(resource.type) && resource.url
          ? [resource.url]
          : [''],
      files: resource.files.length ? resource.files : [null],
    })
    setShowUploadForm(true)
  }
  const deleteResource = async (resource) => {
    if (!(await askConfirm(`Delete "${resource.title}"?`, { label: 'Delete' }))) return
    try {
      const response = await fetch(`/api/resources/${resource.id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      })
      const data = await readAccountResponse(response)
      if (!response.ok) throw new Error(data.error || 'Could not delete resource.')
      setResources((current) => current.filter((item) => item.id !== resource.id))
    } catch (error) {
      notify(error.message)
    }
  }
  const saveResource = async () => {
    if (resourceSaveBusy) return
    const files = uploadFormData.files.filter((file) => file instanceof File)
    const keepFileIds = uploadFormData.files
      .filter((file) => file && !(file instanceof File))
      .map((file) => file.id)
    const urls = uploadFormData.urls.map((url) => url.trim()).filter(Boolean)
    const subject = lecturerAssignments.find((item) => item.subject === uploadFormData.subject)
    const assignmentIds = lecturerAssignments
      .filter(
        (item) =>
          item.subject === uploadFormData.subject && uploadFormData.groups.includes(item.groupName),
      )
      .map((item) => item.id)
    if (
      !uploadFormData.title.trim() ||
      !subject ||
      assignmentIds.length === 0 ||
      (!urls.length && !files.length && !keepFileIds.length)
    ) {
      notify(resourceUploadT('required'))
      return
    }
    if (urls.some((url) => !isHttpUrl(url))) return
    if (files.some((file) => file.size > 25 * 1024 * 1024)) {
      notify(resourceUploadT('invalidFile'))
      return
    }
    setResourceSaveBusy(true)
    try {
      const encodedFiles = await Promise.all(
        files.map(
          (file) =>
            new Promise((resolve, reject) => {
              const reader = new FileReader()
              reader.onload = () => resolve({ name: file.name, dataUrl: reader.result })
              reader.onerror = () => reject(new Error('Could not read the selected file.'))
              reader.readAsDataURL(file)
            }),
        ),
      )
      const response = await fetch(
        editResourceId ? `/api/resources/${editResourceId}` : '/api/resources',
        {
          method: editResourceId ? 'PATCH' : 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: uploadFormData.title.trim(),
            description: uploadFormData.description.trim(),
            subjectId: subject.subjectId,
            assignmentIds,
            urls,
            files: encodedFiles,
            ...(editResourceId ? { keepFileIds } : {}),
          }),
        },
      )
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not add resource.')
      setResources((current) =>
        editResourceId
          ? current.map((item) => (item.id === editResourceId ? data.resource : item))
          : [{ ...data.resource, serverId: data.resource.id }, ...current],
      )
      closeUploadForm()
    } catch (error) {
      notify(error.message)
    } finally {
      setResourceSaveBusy(false)
    }
  }
  // Access control state
  const [selectedGroupSubject, setSelectedGroupSubject] = useState(null) // { group: 'IT 201', subject: 'Data Structures' }
  const [grantedAccess, setGrantedAccess] = useState(new Set())
  const [showCodeDialog, setShowCodeDialog] = useState(false)
  const [codeInput, setCodeInput] = useState('')
  const [codeDialogGroupSubject, setCodeDialogGroupSubject] = useState(null)
  const [showJoinRequestDialog, setShowJoinRequestDialog] = useState(false)
  const [joinRequestGroupSubject, setJoinRequestGroupSubject] = useState(null)
  const [joinRequests, setJoinRequests] = useState([])
  const [showManageCodesDialog, setShowManageCodesDialog] = useState(false)
  const [showManageViewersDialog, setShowManageViewersDialog] = useState(false)
  const [viewerData, setViewerData] = useState({ subjects: [] })
  const [viewerCandidates, setViewerCandidates] = useState([])
  const [viewerTab, setViewerTab] = useState('viewers')
  const [viewerSubjectId, setViewerSubjectId] = useState(null)
  const [viewerGroupId, setViewerGroupId] = useState(null)
  const [addViewerTarget, setAddViewerTarget] = useState(null)
  const [viewerSearch, setViewerSearch] = useState('')
  const viewerDialogRef = useRef(null)
  useEffect(() => {
    if (!showManageViewersDialog || addViewerTarget === null || userType !== 'professor') return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(`/api/lecturer/students?q=${encodeURIComponent(viewerSearch.trim())}`, {
        credentials: 'same-origin',
        signal: controller.signal,
      })
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          if (data?.students) setViewerCandidates(data.students)
        })
        .catch(() => {})
    }, 150)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [showManageViewersDialog, addViewerTarget, viewerSearch, userType])
  useEffect(() => {
    if (!showManageViewersDialog) return
    const previousFocus = document.activeElement
    const focusFrame = window.requestAnimationFrame(() => viewerDialogRef.current?.focus())
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setShowManageViewersDialog(false)
        setAddViewerTarget(null)
        setViewerSearch('')
      } else if (event.key === 'Tab' && viewerDialogRef.current) {
        const focusable = [
          ...viewerDialogRef.current.querySelectorAll(
            'button:not(:disabled), input:not(:disabled)',
          ),
        ]
        if (focusable.length === 0) return
        if (
          event.shiftKey &&
          (document.activeElement === focusable[0] ||
            document.activeElement === viewerDialogRef.current)
        ) {
          event.preventDefault()
          focusable.at(-1).focus()
        } else if (!event.shiftKey && document.activeElement === focusable.at(-1)) {
          event.preventDefault()
          focusable[0].focus()
        }
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.cancelAnimationFrame(focusFrame)
      document.removeEventListener('keydown', onKeyDown)
      previousFocus?.focus()
    }
  }, [showManageViewersDialog])
  const [editingCodeKey, setEditingCodeKey] = useState(null)
  const [newCodeInput, setNewCodeInput] = useState('')
  const [resourceAccessCodes, setResourceAccessCodes] = useState({})
  const [resources, setResources] = useState([])
  const [resourceActionBusy, setResourceActionBusy] = useState(false)

  const refreshStudentResources = useCallback(async () => {
    const [assignmentResponse, resourceResponse] = await Promise.all([
      fetch('/api/student/resource-assignments', { credentials: 'same-origin' }),
      fetch('/api/resources?view=student', { credentials: 'same-origin' }),
    ])
    const [assignmentData, resourceData] = await Promise.all([
      assignmentResponse.json(),
      resourceResponse.json(),
    ])
    if (!assignmentResponse.ok || !resourceResponse.ok)
      throw new Error(assignmentData.error || resourceData.error || 'Could not load resources.')
    setStudentAssignments(assignmentData.assignments)
    setResources(resourceData.resources)
    setGrantedAccess(
      new Set(assignmentData.assignments.filter((item) => item.hasAccess).map((item) => item.id)),
    )
    setJoinRequests(
      assignmentData.assignments
        .filter((item) => item.requestId)
        .map((item) => ({
          id: item.requestId,
          assignmentId: item.id,
          group: item.group,
          subject: item.subject,
          status: item.requestStatus,
        })),
    )
  }, [])

  useEffect(() => {
    if (currentPage !== PAGES.DASHBOARD || activeNav !== 'library' || userType !== 'student') return
    refreshStudentResources().catch((error) => notify(error.message))
  }, [currentPage, activeNav, userType, signedInUserId, refreshStudentResources, notify])

  const refreshLecturerRequests = useCallback(async () => {
    const response = await fetch('/api/lecturer/resource-requests', {
      credentials: 'same-origin',
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Could not load join requests.')
    setJoinRequests(data.requests)
  }, [])

  const submitStudentCode = async () => {
    if (!codeDialogGroupSubject || resourceActionBusy) return
    setResourceActionBusy(true)
    try {
      const response = await fetch(
        `/api/student/resource-assignments/${codeDialogGroupSubject.id}/code`,
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: codeInput }),
        },
      )
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not verify the access code.')
      await refreshStudentResources()
      setShowCodeDialog(false)
      setCodeInput('')
      setCodeDialogGroupSubject(null)
    } catch (error) {
      notify(error.message)
    } finally {
      setResourceActionBusy(false)
    }
  }

  const sendStudentResourceRequest = async () => {
    if (!joinRequestGroupSubject || resourceActionBusy) return
    setResourceActionBusy(true)
    try {
      const response = await fetch(
        `/api/student/resource-assignments/${joinRequestGroupSubject.id}/requests`,
        { method: 'POST', credentials: 'same-origin' },
      )
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not send the request.')
      await refreshStudentResources()
      setShowJoinRequestDialog(false)
      setJoinRequestGroupSubject(null)
    } catch (error) {
      notify(error.message)
    } finally {
      setResourceActionBusy(false)
    }
  }

  const cancelStudentResourceRequest = async (request) => {
    if (
      resourceActionBusy ||
      !(await askConfirm('Are you sure you want to cancel your join request?', {
        label: 'Cancel request',
      }))
    )
      return
    setResourceActionBusy(true)
    try {
      const response = await fetch(`/api/student/resource-requests/${request.id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not cancel the request.')
      await refreshStudentResources()
    } catch (error) {
      notify(error.message)
    } finally {
      setResourceActionBusy(false)
    }
  }

  const ownedAssignments = resourceOwnerUserId === signedInUserId ? lecturerAssignments : []
  const ownedJoinRequests = joinRequests.filter((request) =>
    ownedAssignments.some((item) => item.id === request.assignmentId),
  )
  const visibleViewerData = resourceOwnerUserId === signedInUserId ? viewerData : { subjects: [] }
  const lecturerResources =
    resourceOwnerUserId === signedInUserId ? resources.filter((resource) => resource.serverId) : []

  useEffect(() => {
    if (currentPage !== PAGES.DASHBOARD || activeNav !== 'library' || userType !== 'professor')
      return
    let active = true
    const load = (path) =>
      fetch(path, { credentials: 'same-origin' }).then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Could not load resources.')
        return data
      })
    Promise.all([
      load('/api/lecturer/assignments'),
      load('/api/resources?view=lecturer'),
      load('/api/lecturer/viewers'),
      load('/api/lecturer/resource-requests'),
    ])
      .then(([assignmentData, resourceData, viewerResult, requestData]) => {
        if (!active) return
        const assignments = assignmentData.assignments
        setLecturerAssignments(assignments)
        setResources(
          resourceData.resources.map((resource) => ({ ...resource, serverId: resource.id })),
        )
        setResourceAccessCodes(
          Object.fromEntries(
            assignments.map((item) => [`${item.groupName}-${item.subject}`, item.code || '']),
          ),
        )
        setViewerData(buildLecturerViewerData(assignments, viewerResult.viewers))
        setJoinRequests(requestData.requests)
        setResourceOwnerUserId(signedInUserId)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [currentPage, activeNav, userType, signedInUserId])

  const viewerT = (key, values = {}) => {
    const template =
      (VIEWER_TEXT[preferences.language] || VIEWER_TEXT.en)[key] || VIEWER_TEXT.en[key] || key
    return Object.entries(values).reduce(
      (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
      template,
    )
  }
  const currentViewerSubject = visibleViewerData.subjects.find(
    (subject) => subject.id === viewerSubjectId,
  )
  const currentViewerGroup = currentViewerSubject?.groups.find(
    (group) => group.id === viewerGroupId,
  )
  const allViewerIds = new Set([
    ...visibleViewerData.subjects.flatMap((subject) =>
      subject.groups.flatMap((group) =>
        [...group.viewers, ...group.otherViewers].map((viewer) => viewer.studentId),
      ),
    ),
  ])
  const viewerCount = allViewerIds.size

  const openManageViewers = (tab = 'viewers') => {
    refreshLecturerRequests().catch((error) => notify(error.message))
    setViewerTab(tab)
    setViewerSubjectId(null)
    setViewerGroupId(null)
    setAddViewerTarget(null)
    setViewerSearch('')
    setShowManageViewersDialog(true)
  }
  const followNotification = useCallback(
    async (id, signal) => {
      const response = await fetch(`/api/notifications/${id}/read`, { method: 'POST', signal })
      const { notification, unreadCount } = await readAccountResponse(response)
      if (!response.ok) throw new Error('This notification is no longer available.')
      if (signal?.aborted) return

      setUnreadNotificationCount(unreadCount)
      setServerNotifications((current) =>
        current.map((item) => (item.id === id ? { ...item, isRead: true } : item)),
      )

      const { type, chatId, postId, senderId } = notification
      if (userType === 'admin') {
        setAdminActiveNav(type === 'admin_registration' ? 'users' : 'reported_content')
      } else if (type.startsWith('chat_')) {
        setChatFilter('All')
        setActiveNav('messages')
        if (!chatId || type === 'chat_removed') {
          setSelectedChat(null)
          return
        }
        const response = await fetch(`/api/chats?focus=${chatId}`, { signal })
        if (!response.ok) throw new Error('Could not open the conversation.')
        const { chats } = await response.json()
        if (signal?.aborted) return
        const chat = chats.find((item) => item.serverId === chatId)
        if (!chat) {
          setSelectedChat(null)
          throw new Error('This conversation is no longer available.')
        }
        setChatFilter(chat.archived ? 'Archived' : 'All')
        setChats(chats)
        setSelectedChat(chat.id)
      } else if (postId) {
        const response = await fetch(`/api/posts/${postId}`, { signal })
        if (!response.ok) throw new Error('This post is no longer available.')
        const { post } = await response.json()
        if (signal?.aborted) return
        focusedNotificationPost.current = post.id
        setPosts((current) =>
          current.some((item) => item.id === post.id) ? current : [post, ...current],
        )
        setFocusedPostId(post.id)
        setActiveNav('home')
      } else if (type.startsWith('course_') || type.startsWith('resource_')) {
        setActiveNav('library')
        if (type === 'resource_request' && userType === 'professor') {
          refreshLecturerRequests().catch((error) => notify(error.message))
          setViewerTab('requests')
          setViewerSubjectId(null)
          setViewerGroupId(null)
          setAddViewerTarget(null)
          setViewerSearch('')
          setShowManageViewersDialog(true)
        }
      } else if (type === 'connection_request') {
        setViewingUserId(null)
        setActiveNav('profile')
        setShowConnectionsModal(true)
      } else if (type === 'connection_accepted' && senderId) {
        openPublicProfile({ id: senderId })
      } else {
        setActiveNav('notifications')
      }
    },
    [notify, openPublicProfile, refreshLecturerRequests, userType],
  )

  useEffect(() => {
    if (!signedInUserId || currentPage !== PAGES.DASHBOARD) return
    const url = new URL(window.location.href)
    const id = Number(url.searchParams.get('notification'))
    if (!Number.isSafeInteger(id) || id < 1) return

    const controller = new AbortController()
    const clearNotificationLink = () => {
      if (controller.signal.aborted) return
      url.searchParams.delete('notification')
      window.history.replaceState(null, '', url)
    }
    followNotification(id, controller.signal)
      .then(clearNotificationLink)
      .catch((error) => {
        if (controller.signal.aborted) return
        clearNotificationLink()
        notify(error.message)
      })
    return () => controller.abort()
  }, [currentPage, followNotification, notify, signedInUserId])

  const closeManageViewers = () => {
    setShowManageViewersDialog(false)
    setAddViewerTarget(null)
    setViewerSearch('')
  }
  const goBackInViewers = () => {
    setAddViewerTarget(null)
    setViewerSearch('')
    if (viewerGroupId) setViewerGroupId(null)
    else setViewerSubjectId(null)
  }
  const reloadLecturerViewers = async () => {
    const response = await fetch('/api/lecturer/viewers', { credentials: 'same-origin' })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Could not load viewers.')
    setViewerData(buildLecturerViewerData(ownedAssignments, data.viewers))
  }
  const reviewLecturerRequest = async (request, status) => {
    if (resourceActionBusy) return
    setResourceActionBusy(true)
    try {
      const response = await fetch(`/api/lecturer/resource-requests/${request.id}`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not review the request.')
      await Promise.all([refreshLecturerRequests(), reloadLecturerViewers()])
    } catch (error) {
      notify(error.message)
    } finally {
      setResourceActionBusy(false)
    }
  }
  const addViewer = async (student, target) => {
    const assignmentId = Number(String(target).replace('other-', ''))
    try {
      const response = await fetch('/api/lecturer/viewers', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignmentId, studentId: student.id }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not add viewer.')
      await reloadLecturerViewers()
      setAddViewerTarget(null)
      setViewerSearch('')
    } catch (error) {
      notify(error.message)
    }
  }
  const removeViewer = async (viewer) => {
    if (
      !(await askConfirm(viewerT('removeConfirm', { name: viewer.fullName }), {
        label: 'Remove',
      }))
    )
      return
    try {
      const response = await fetch(`/api/lecturer/viewers/${viewer.id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not remove viewer.')
      await reloadLecturerViewers()
    } catch (error) {
      notify(error.message)
    }
  }
  const renderViewerAddForm = (target) => {
    if (addViewerTarget !== target) return null
    const isOther = String(target).startsWith('other-')
    const assignmentId = Number(String(target).replace('other-', ''))
    const targetGroup = visibleViewerData.subjects
      .flatMap((subject) => subject.groups)
      .find((group) => group.id === assignmentId)
    const targetViewerIds = new Set(
      [...(targetGroup?.viewers || []), ...(targetGroup?.otherViewers || [])].map(
        (viewer) => viewer.studentId,
      ),
    )
    const candidates = viewerCandidates.filter(
      (student) =>
        !targetViewerIds.has(student.id) &&
        (isOther
          ? student.groupName !== targetGroup?.name
          : student.groupName === targetGroup?.name),
    )
    return (
      <div className="viewer-add-form">
        <div className="viewer-add-controls">
          <input
            className="settings-input"
            type="search"
            value={viewerSearch}
            onChange={(event) => setViewerSearch(event.target.value)}
            placeholder={viewerT('searchStudent')}
            aria-label={viewerT('searchStudent')}
            autoFocus
          />
          <button
            type="button"
            className="library-upload-cancel"
            onClick={() => {
              setAddViewerTarget(null)
              setViewerSearch('')
            }}
          >
            {viewerT('cancel')}
          </button>
        </div>
        <div className="viewer-student-results">
          {candidates.length === 0 ? (
            <p className="viewer-empty">{viewerT('noStudents')}</p>
          ) : (
            candidates.map((student) => (
              <div className="viewer-row" key={student.id}>
                <div className="viewer-person">
                  <strong>{student.fullName}</strong>
                  <span>{student.email}</span>
                  <small>{viewerT('groupLabel', { name: student.groupName })}</small>
                </div>
                <button
                  type="button"
                  className="viewer-add-button"
                  aria-label={`${viewerT('addViewer')}: ${student.fullName}`}
                  onClick={() => addViewer(student, target)}
                >
                  {viewerT('add')}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    )
  }
  const renderViewerRows = (viewers) =>
    viewers.length === 0 ? (
      <p className="viewer-empty">{viewerT('noViewers')}</p>
    ) : (
      viewers.map((viewer) => (
        <div className="viewer-row" key={viewer.id}>
          <div className="viewer-person">
            <strong>{viewer.fullName}</strong>
            <span>{viewer.email}</span>
            <small>{viewerT('groupLabel', { name: viewer.groupName || '—' })}</small>
          </div>
          <span className={`viewer-status viewer-status-${viewer.status}`}>
            {viewerT(viewer.status)}
          </span>
          <button
            type="button"
            className="viewer-remove-button"
            aria-label={`${viewerT('removeViewer')}: ${viewer.fullName}`}
            title={viewerT('removeViewer')}
            onClick={() => removeViewer(viewer)}
          >
            <img src="/assets/icons/trash.svg" alt="" width="18" height="18" />
          </button>
        </div>
      ))
    )

  // Admin State Management
  const [adminActiveNav, setAdminActiveNav] = useState('overview')
  const [adminUsers, setAdminUsers] = useState([])
  const [userFilter, setUserFilter] = useState('all') // 'all', 'student', 'professor', 'active', 'suspended', 'unverified', 'archived', 'graduated'
  const [selectedUser, setSelectedUser] = useState(null)
  const [showGraduationModal, setShowGraduationModal] = useState(false)
  const [graduationDate, setGraduationDate] = useState('')
  const [reportedContent, setReportedContent] = useState([])
  const [contentFilter, setContentFilter] = useState('pending') // 'pending', 'closed', 'all'
  const [selectedReport, setSelectedReport] = useState(null)
  const [platformDepartments, setPlatformDepartments] = useState([])
  const [platformSubjects, setPlatformSubjects] = useState([])
  const [platformGroups, setPlatformGroups] = useState([])
  const [teachingAssignments, setTeachingAssignments] = useState([])
  const [adminDataError, setAdminDataError] = useState('')
  const refreshAdminData = useCallback(async () => {
    const [users, academic] = await Promise.all([
      adminRequest('users'),
      adminRequest('academic-data'),
    ])
    setAdminUsers(
      users.users.map((user) => ({
        ...user,
        name: user.name || '',
        surname: user.surname || '',
        status: user.active ? 'active' : 'suspended',
        groupIdValue: user.groupId,
        groupId:
          user.groupName ||
          user.departmentName ||
          (user.roles.includes('admin') ? ADMIN_DEPARTMENT_LABEL : ''),
        graduationDate: user.graduationDate?.slice(0, 10) || null,
      })),
    )
    setPlatformDepartments(academic.departments)
    setPlatformSubjects(academic.subjects)
    setPlatformGroups(academic.groups)
    setTeachingAssignments(academic.assignments)
    setAdminDataError('')
  }, [])

  const updateAdminData = async (path, method, body) => {
    try {
      await adminRequest(path, method, body)
      await refreshAdminData()
      return true
    } catch (error) {
      setAdminDataError(error.message)
      return false
    }
  }
  const [securitySettings, setSecuritySettings] = useState(null)
  const [sessionTimeout, setSessionTimeout] = useState('')
  const [securitySaving, setSecuritySaving] = useState(false)
  const securityRequest = useRef(false)

  useEffect(() => {
    if (
      currentPage !== PAGES.DASHBOARD ||
      userType !== 'admin' ||
      adminActiveNav !== 'system_settings'
    )
      return
    let active = true
    setSecuritySettings(null)
    setSessionTimeout('')
    adminRequest('security-settings')
      .then(({ settings }) => {
        if (!active) return
        setSecuritySettings(settings)
        setSessionTimeout(String(settings.sessionTimeoutMinutes))
      })
      .catch((error) => {
        if (active) notify(error.message)
      })
    return () => {
      active = false
    }
  }, [currentPage, userType, adminActiveNav, signedInUserId, notify])

  const saveSecuritySetting = async (change) => {
    if (!securitySettings || securityRequest.current) return
    securityRequest.current = true
    setSecuritySaving(true)
    try {
      const { settings } = await adminRequest('security-settings', 'PATCH', change)
      setSecuritySettings(settings)
      if (change.sessionTimeoutMinutes !== undefined) {
        setSessionTimeout(String(settings.sessionTimeoutMinutes))
      }
    } catch (error) {
      if (change.sessionTimeoutMinutes !== undefined) {
        setSessionTimeout(String(securitySettings.sessionTimeoutMinutes))
      }
      notify(error.message)
    } finally {
      securityRequest.current = false
      setSecuritySaving(false)
    }
  }

  const commitSessionTimeout = () => {
    if (!securitySettings) return
    const minutes = Number(sessionTimeout)
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > 1440) {
      setSessionTimeout(String(securitySettings.sessionTimeoutMinutes))
      notify('Enter a session timeout between 5 and 1440 minutes.')
      return
    }
    if (minutes !== securitySettings.sessionTimeoutMinutes) {
      void saveSecuritySetting({ sessionTimeoutMinutes: minutes })
    }
  }

  // Admin Settings State
  const [adminSelectedSetting, setAdminSelectedSetting] = useState('account')
  const [adminSecuritySubPage, setAdminSecuritySubPage] = useState(null)
  const adminFileInputRef = useRef(null)

  const adminAccountDataDefault = {
    name: '',
    surname: '',
    email: '',
    department: ADMIN_DEPARTMENT_LABEL,
    info: '',
  }
  const [adminAccountData, setAdminAccountData] = useState(adminAccountDataDefault)
  const [adminPreferences, setAdminPreferences] = useState(DEFAULT_ADMIN_PREFERENCES)
  const [adminNotificationSettings, setAdminNotificationSettings] = useState(
    DEFAULT_ADMIN_NOTIFICATION_SETTINGS,
  )
  const [adminSettingsCurrentPassword, setAdminSettingsCurrentPassword] = useState('')
  const [adminSettingsNewPassword, setAdminSettingsNewPassword] = useState('')
  const [adminSettingsConfirmPassword, setAdminSettingsConfirmPassword] = useState('')
  const [showAdminCurrentPassword, setShowAdminCurrentPassword] = useState(false)
  const [showAdminNewPassword, setShowAdminNewPassword] = useState(false)
  const [showAdminConfirmPassword, setShowAdminConfirmPassword] = useState(false)
  const [adminSettingsPasswordError, setAdminSettingsPasswordError] = useState('')

  useEffect(() => {
    if (!signedInUserId) return
    let active = true
    Promise.all(
      ['profile', 'settings', 'blocked-users', 'sessions'].map(async (path) => {
        const response = await fetch(`/api/me/${path}`, { credentials: 'same-origin' })
        const data = await readAccountResponse(response)
        if (!response.ok) throw new Error(data.error || 'Could not load account settings.')
        return data
      }),
    )
      .then(([profileData, settingsData, blockedData, sessionData]) => {
        if (!active) return
        const profile = profileData.profile
        setSavedProfile(profile)
        const settings = settingsData.settings
        setAccountData({
          name: profile.firstName || '',
          surname: profile.lastName || '',
          email: profile.email,
          groupId: userType === 'professor' ? profile.department || '' : profile.groupName || '',
          info: profile.bio || '',
        })
        setAdminAccountData((current) => ({
          ...current,
          name: profile.firstName || '',
          surname: profile.lastName || '',
          email: profile.email,
          department: userType === 'admin' ? ADMIN_DEPARTMENT_LABEL : profile.department || '',
          info: profile.bio || '',
        }))
        setNotificationSettings({
          ...DEFAULT_NOTIFICATION_SETTINGS,
          ...settings.notificationSettings,
        })
        setPrivacySettings({ ...DEFAULT_PRIVACY_SETTINGS, ...settings.privacySettings })
        setPreferences({ language: 'en', ...settings.preferences })
        setAdminNotificationSettings({
          ...DEFAULT_ADMIN_NOTIFICATION_SETTINGS,
          ...settings.adminNotificationSettings,
        })
        setAdminPreferences({ ...DEFAULT_ADMIN_PREFERENCES, ...settings.adminPreferences })
        setBlockedUsers(blockedData.users)
        setActiveSessions(
          sessionData.sessions.map((session) => ({
            id: session.id,
            device: session.userAgent || 'Unknown device',
            location: session.ipAddress || 'Unknown address',
            lastActive: new Date(session.createdAt).toLocaleString(),
            current: session.current,
          })),
        )
        browserPushEnabled()
          .then((enabled) => {
            if (active) setPushOnDevice(enabled)
          })
          .catch(() => {})
        setSettingsLoadedFor(signedInUserId)
      })
      .catch((error) => notify(error.message))
    return () => {
      active = false
    }
  }, [signedInUserId, userType, notify])

  useEffect(() => {
    if (!signedInUserId || settingsLoadedFor !== signedInUserId) return
    const showingOwnProfile =
      userType === 'admin'
        ? adminActiveNav === 'settings'
        : activeNav === 'settings' || (activeNav === 'profile' && !viewingUserId)
    if (!showingOwnProfile) return

    let active = true
    const refreshAcademicDetails = async () => {
      try {
        const response = await fetch('/api/me/profile', { credentials: 'same-origin' })
        const data = await readAccountResponse(response)
        if (!response.ok || !active) return
        const profile = data.profile
        setSavedProfile(profile)
        setAccountData((current) => ({
          ...current,
          groupId: userType === 'professor' ? profile.department || '' : profile.groupName || '',
        }))
        setAdminAccountData((current) => ({
          ...current,
          department: userType === 'admin' ? ADMIN_DEPARTMENT_LABEL : profile.department || '',
        }))
      } catch {
        // Keep the last loaded account details if the refresh is temporarily unavailable.
      }
    }

    refreshAcademicDetails()
    window.addEventListener('focus', refreshAcademicDetails)
    return () => {
      active = false
      window.removeEventListener('focus', refreshAcademicDetails)
    }
  }, [activeNav, adminActiveNav, settingsLoadedFor, signedInUserId, userType, viewingUserId])

  useEffect(() => {
    if (!signedInUserId || settingsLoadedFor !== signedInUserId) return
    const timer = window.setTimeout(() => {
      fetch('/api/me/settings', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notificationSettings,
          privacySettings,
          preferences,
          adminNotificationSettings,
          adminPreferences,
        }),
      })
        .then(async (response) => {
          if (!response.ok) {
            const data = await readAccountResponse(response)
            throw new Error(data.error || 'Could not save settings.')
          }
        })
        .catch((error) => notify(error.message))
    }, 250)
    return () => window.clearTimeout(timer)
  }, [
    signedInUserId,
    settingsLoadedFor,
    notificationSettings,
    privacySettings,
    preferences,
    adminNotificationSettings,
    adminPreferences,
    notify,
  ])

  const saveOwnProfile = async (data) => {
    const response = await fetch('/api/me/profile', {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: data.name,
        lastName: data.surname,
        bio: data.info || '',
      }),
    })
    const result = await readAccountResponse(response)
    if (!response.ok) throw new Error(result.error || 'Could not save your profile.')
    setSavedProfile(result.profile)
    setAccountData((current) => ({
      ...current,
      name: result.profile.firstName,
      surname: result.profile.lastName,
      info: result.profile.bio || '',
    }))
    setAdminAccountData((current) => ({
      ...current,
      name: result.profile.firstName,
      surname: result.profile.lastName,
      info: result.profile.bio || '',
    }))
    setPosts((current) =>
      current.map((post) =>
        post.authorId === signedInUserId
          ? { ...post, author: `${result.profile.firstName} ${result.profile.lastName}` }
          : post,
      ),
    )
  }

  const changeOwnPassword = async (currentPassword, newPassword) => {
    const response = await fetch('/api/me/password', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    })
    const data = await readAccountResponse(response)
    if (!response.ok) throw new Error(data.error || 'Could not change password.')
  }

  const revokeSession = async (sessionId) => {
    const response = await fetch(`/api/me/sessions/${sessionId}`, {
      method: 'DELETE',
      credentials: 'same-origin',
    })
    const data = await readAccountResponse(response)
    if (!response.ok) throw new Error(data.error || 'Could not sign out this device.')
    setActiveSessions((current) => current.filter((session) => session.id !== sessionId))
  }

  const revokeOtherSessions = async () => {
    const response = await fetch('/api/me/sessions/others', {
      method: 'DELETE',
      credentials: 'same-origin',
    })
    const data = await readAccountResponse(response)
    if (!response.ok) throw new Error(data.error || 'Could not sign out other devices.')
    setActiveSessions((current) => current.filter((session) => session.current))
  }

  // Authentication State
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [adminCodeMode, setAdminCodeMode] = useState(false)
  const [adminCodeEmail, setAdminCodeEmail] = useState('')
  const [adminCode, setAdminCode] = useState('')
  const [adminCodeNotice, setAdminCodeNotice] = useState('')
  const [signInErrors, setSignInErrors] = useState({ email: '', password: '' })

  useEffect(() => {
    if (currentPage !== PAGES.DASHBOARD || userType === 'admin') return
    let active = true
    Promise.all([
      fetch('/api/posts', { credentials: 'same-origin' }).then((response) =>
        response.ok ? response.json() : null,
      ),
      fetch('/api/posts/saved', { credentials: 'same-origin' }).then((response) =>
        response.ok ? response.json() : null,
      ),
      fetch('/api/people/recommendations', { credentials: 'same-origin' }).then((response) =>
        response.ok ? response.json() : null,
      ),
    ])
      .then(([feed, saved, recommendations]) => {
        if (!active) return
        if (feed?.posts) {
          setPosts((current) => {
            const merged = new Map(feed.posts.map((post) => [post.id, post]))
            for (const post of saved?.posts || []) {
              if (!merged.has(post.id)) merged.set(post.id, post)
            }
            return [
              ...merged.values(),
              ...current.filter(
                (post) => post.id === focusedNotificationPost.current && !merged.has(post.id),
              ),
            ]
          })
        }
        if (saved?.posts)
          setSavedPosts(
            (current) =>
              new Set(
                [...current]
                  .filter((id) => typeof id === 'string')
                  .concat(saved.posts.map((post) => post.id)),
              ),
          )
        if (recommendations?.people)
          setRecommendedUsers(
            recommendations.people.map((person) => ({
              ...person,
              groupId: person.groupName || person.department || '',
            })),
          )
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [currentPage, userType, signedInUserId, activeNav])

  useEffect(() => {
    if (currentPage !== PAGES.DASHBOARD || activeNav !== 'messages' || !showSearchResults) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(`/api/chats/search?q=${encodeURIComponent(chatSearchQuery.trim())}`, {
        credentials: 'same-origin',
        signal: controller.signal,
      })
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          if (data?.results) setSearchResults(data.results)
        })
        .catch(() => {})
    }, 150)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [currentPage, activeNav, showSearchResults, chatSearchQuery])

  useEffect(() => {
    if (currentPage !== PAGES.DASHBOARD || userType !== 'admin') return
    let active = true
    fetch('/api/admin/reports', { credentials: 'same-origin' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (active && data?.reports) setReportedContent(data.reports)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [currentPage, userType, adminActiveNav])

  useEffect(() => {
    if (currentPage !== PAGES.DASHBOARD || userType !== 'admin') return
    refreshAdminData().catch((error) => setAdminDataError(error.message))
  }, [currentPage, userType, refreshAdminData])

  useEffect(() => {
    const match = /^#post-(\d+)$/.exec(window.location.hash)
    if (currentPage === PAGES.DASHBOARD && match) {
      setActiveNav('home')
      setFocusedPostId(Number(match[1]))
    }
  }, [currentPage])

  useEffect(() => {
    if (activeNav !== 'home' || !focusedPostId) return
    const timer = window.setTimeout(
      () =>
        document
          .getElementById(`post-${focusedPostId}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      100,
    )
    return () => window.clearTimeout(timer)
  }, [activeNav, focusedPostId, posts])

  // Save userType to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('userType', userType)
  }, [userType])

  const [deleteAccountPassword, setDeleteAccountPassword] = useState('')
  const [deleteAccountError, setDeleteAccountError] = useState('')
  const [deleteAccountBusy, setDeleteAccountBusy] = useState(false)

  // Sign Up State
  const [signUpStep, setSignUpStep] = useState(1) // 1 = email verification, 2 = form
  const [signUpData, setSignUpData] = useState({
    name: '',
    surname: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [signUpEmailVerificationCode, setSignUpEmailVerificationCode] = useState(
    Array(VERIFICATION_CODE_LENGTH).fill(''),
  )
  const [signUpCodeExpiresAt, setSignUpCodeExpiresAt] = useState('')
  const [signUpResendAvailableAt, setSignUpResendAvailableAt] = useState('')
  const [signUpNotice, setSignUpNotice] = useState('')
  const [signUpEmailVerified, setSignUpEmailVerified] = useState(false)
  const [showSignUpPassword, setShowSignUpPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [signUpUserType, setSignUpUserType] = useState(USER_TYPES[0])
  const [signUpErrors, setSignUpErrors] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    code: '',
  })
  // Forgot Password State
  const [forgotPasswordStep, setForgotPasswordStep] = useState(1)
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState('')
  const [verificationCode, setVerificationCode] = useState(Array(VERIFICATION_CODE_LENGTH).fill(''))
  const [resetCodeExpiresAt, setResetCodeExpiresAt] = useState('')
  const [resetResendAvailableAt, setResetResendAvailableAt] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false)
  const [forgotPasswordErrors, setForgotPasswordErrors] = useState({
    email: '',
    code: '',
    password: '',
    confirmPassword: '',
  })
  const [resetToken, setResetToken] = useState('')
  const [resetNotice, setResetNotice] = useState('')
  const [resetSuccess, setResetSuccess] = useState('')

  // Memoized Values
  const activeChat = useMemo(() => {
    return chats.find((chat) => chat.id === selectedChat)
  }, [chats, selectedChat])

  useEffect(() => {
    if (chatMediaPreview && chatMediaPreview.chatId !== activeChat?.id) {
      setChatMediaPreview(null)
    }
  }, [activeChat?.id, chatMediaPreview])

  const reloadChats = useCallback(async () => {
    const response = await fetch('/api/chats', { credentials: 'same-origin' })
    const data = await readAccountResponse(response)
    if (!response.ok) throw new Error(data.error || 'Could not load chats.')
    setChats(data.chats)
    return data.chats
  }, [])

  useEffect(() => {
    if (!signedInUserId || userType === 'admin' || currentPage !== PAGES.DASHBOARD) return
    const controller = new AbortController()
    let busy = false
    const sync = async () => {
      if (busy || document.visibilityState !== 'visible') return
      busy = true
      try {
        const readChatId =
          activeNav === 'messages' && selectedChat && document.hasFocus()
            ? Number(selectedChat.slice(3))
            : null
        const snapshot = await fetchChatSnapshot(
          readChatId,
          controller.signal,
          selectedChat ? Number(selectedChat.slice(3)) : null,
        )
        if (controller.signal.aborted) return
        if (activeNav === 'messages') {
          setChats(snapshot)
          setSelectedChat((current) =>
            current && snapshot.some((chat) => chat.id === current) ? current : null,
          )
        }
      } catch {
        // Retry on the next refresh.
      } finally {
        busy = false
      }
    }
    sync()
    const timer = window.setInterval(sync, activeNav === 'messages' ? 3000 : 12000)
    window.addEventListener('focus', sync)
    return () => {
      controller.abort()
      window.clearInterval(timer)
      window.removeEventListener('focus', sync)
    }
  }, [signedInUserId, currentPage, activeNav, selectedChat, userType])

  const removeGroupMember = async (chat, member) => {
    if (!(await askConfirm(`Remove ${member.name} from ${chat.name}?`, { label: 'Remove' }))) return
    try {
      const response = await fetch(`/api/chats/${chat.serverId}/members/${member.id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      })
      const data = await readAccountResponse(response)
      if (!response.ok) throw new Error(data.error || 'Could not remove the member.')
      await reloadChats()
    } catch (error) {
      notify(error.message, 'error')
    }
  }

  const handleMessageReaction = async (chat, message, emoji) => {
    if (reactionBusy || !chat.serverId || !message.id.startsWith('db-message-')) return
    const messageId = message.id.slice('db-message-'.length)
    const alreadySelected = message.reactions?.some(
      (reaction) => reaction.emoji === emoji && reaction.reactedByMe,
    )
    setReactionBusy(true)
    try {
      const response = await fetch(`/api/chats/${chat.serverId}/messages/${messageId}/reaction`, {
        method: alreadySelected ? 'DELETE' : 'PUT',
        credentials: 'same-origin',
        ...(!alreadySelected
          ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ emoji }) }
          : {}),
      })
      const data = await readAccountResponse(response)
      if (!response.ok) throw new Error(data.error || 'Could not update reaction.')
      setChats((current) =>
        current.map((item) =>
          item.id === chat.id
            ? {
                ...item,
                messages: item.messages.map((entry) =>
                  entry.id === message.id ? { ...entry, reactions: data.reactions } : entry,
                ),
              }
            : item,
        ),
      )
      setReactionPickerMessageId(null)
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setReactionBusy(false)
    }
  }

  const chatSharedContent = useMemo(() => {
    const content = { Media: [], Files: [], Voice: [], Links: [] }
    for (const message of activeChat?.messages || []) {
      if (message.mediaUrl && /^(https?:\/\/|\/)/i.test(message.mediaUrl)) {
        const path = message.mediaUrl.split('?')[0]
        const section =
          /^(image|video)\//.test(message.mediaType || '') ||
          /\.(png|jpe?g|gif|webp|svg|mp4|mov|webm|m4v)$/i.test(path)
            ? 'Media'
            : (message.mediaType || '').startsWith('audio/') ||
                /\.(mp3|m4a|wav|ogg|opus|aac)$/i.test(path)
              ? 'Voice'
              : 'Files'
        content[section].push({
          id: `${message.id}-media`,
          url: message.mediaUrl,
          label: message.mediaName || path.split('/').at(-1) || message.mediaUrl,
          type: message.mediaType,
        })
      }
      if (message.sharedPost?.image && /^(https?:\/\/|\/)/i.test(message.sharedPost.image)) {
        content.Media.push({
          id: `${message.id}-post-image`,
          url: message.sharedPost.image,
          label: message.sharedPost.author || 'Shared post image',
        })
      }
      for (const [index, url] of [
        ...(message.text || '').matchAll(/https?:\/\/[^\s<>]+/gi),
      ].entries()) {
        const link = url[0].replace(/[),.!?]+$/, '')
        content.Links.push({ id: `${message.id}-link-${index}`, url: link, label: link })
      }
    }
    return content
  }, [activeChat])

  const [registrationToken, setRegistrationToken] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [pendingRoleUser, setPendingRoleUser] = useState(null)

  const handleLogout = useCallback(async () => {
    try {
      await disableBrowserPush().catch(() => {})
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
    } catch {
      /* The local screen still returns to sign in if the API is temporarily unavailable. */
    }
    closePushNotifications().catch(() => {})
    setPushOnDevice(false)
    setEmail('')
    setPassword('')
    setPendingRoleUser(null)
    focusedNotificationPost.current = null
    setSignedInUserId(null)
    setSettingsLoadedFor(null)
    setConnectionsList([])
    setIncomingConnectionRequests([])
    setProfileConnectionCount(null)
    setViewedProfile(null)
    setViewingUserId(null)
    setServerNotifications([])
    setUnreadNotificationCount(0)
    setCurrentPage(PAGES.SIGNIN)
  }, [])

  useEffect(() => {
    if (!signedInUserId) return
    let mounted = true
    let active = true
    let checking = false

    const recordActivity = () => {
      active = true
    }
    const checkSession = async () => {
      if (checking || document.visibilityState !== 'visible') return
      checking = true
      const touch = active
      active = false
      try {
        const response = await fetch(touch ? '/api/me/presence' : '/api/auth/me', {
          method: touch ? 'POST' : 'GET',
          credentials: 'same-origin',
        })
        if (mounted && response.status === 401) {
          await handleLogout()
          setAuthMessage('Your session ended. Please sign in again.')
        } else if (touch && !response.ok) {
          active = true
        }
      } catch {
        if (touch) active = true
      } finally {
        checking = false
      }
    }

    const activityEvents = ['pointerdown', 'keydown', 'wheel']
    activityEvents.forEach((event) =>
      window.addEventListener(event, recordActivity, { passive: true }),
    )
    window.addEventListener('focus', checkSession)
    document.addEventListener('visibilitychange', checkSession)
    checkSession()
    const timer = window.setInterval(checkSession, 25_000)
    return () => {
      mounted = false
      window.clearInterval(timer)
      activityEvents.forEach((event) => window.removeEventListener(event, recordActivity))
      window.removeEventListener('focus', checkSession)
      document.removeEventListener('visibilitychange', checkSession)
    }
  }, [signedInUserId, handleLogout])

  const activateRole = useCallback((user, role) => {
    const type = role === 'lecturer' ? 'professor' : role
    const defaults = getDefaultAccountData(type)
    const avatar = user.avatarUrl || defaultProfilePhoto(user.roles || [role])
    const legacyPhoto = localStorage.getItem('profilePhoto')
    let legacyEmail = ''
    try {
      legacyEmail = JSON.parse(localStorage.getItem('accountData') || '{}').email || ''
    } catch {
      /* Ignore old browser-only account data. */
    }
    setUserType(type)
    setSettingsLoadedFor(null)
    setSignedInUserId(user.id)
    setConnectionsList([])
    setIncomingConnectionRequests([])
    setProfileConnectionCount(null)
    setViewedProfile(null)
    setViewingUserId(null)
    setAccountData({
      ...defaults,
      name: user.firstName,
      surname: user.lastName,
      email: user.email,
      groupId: '',
      info: '',
    })
    setProfilePhoto(avatar)
    setServerProfilePhoto(avatar)
    if (!user.avatarUrl && legacyEmail === user.email && legacyPhoto?.startsWith('data:image/')) {
      uploadProfilePhoto(legacyPhoto)
        .then((avatarUrl) => {
          setProfilePhoto(avatarUrl)
          setServerProfilePhoto(avatarUrl)
          localStorage.removeItem('profilePhoto')
        })
        .catch(() => {})
    }
    if (type === 'admin') setAdminActiveNav('overview')
    setPendingRoleUser(null)
    setCurrentPage(PAGES.DASHBOARD)
  }, [])

  const applyAuthenticatedUser = useCallback(
    (user) => {
      const roles = user.roles?.length ? user.roles : [user.role]
      if (roles.length > 1) {
        setPendingRoleUser(user)
        setCurrentPage(PAGES.CHOOSE_ROLE)
      } else activateRole(user, roles[0])
    },
    [activateRole],
  )

  useEffect(() => {
    let active = true
    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (active && data?.user) applyAuthenticatedUser(data.user)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [applyAuthenticatedUser])

  const handleAdminCode = async (event) => {
    event.preventDefault()
    const requestedEmail = email.trim()
    const validationError = validateEmail(requestedEmail)
    if (validationError) return setAuthMessage(validationError)
    const verifying = adminCodeEmail === requestedEmail && Boolean(adminCode)
    if (verifying && !/^\d{6}$/.test(adminCode)) return setAuthMessage('Enter the six-digit code.')
    setAuthBusy(true)
    setAuthMessage('')
    try {
      const response = await fetch(`/api/auth/admin-code/${verifying ? 'verify' : 'start'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: requestedEmail, ...(verifying ? { code: adminCode } : {}) }),
      })
      const data = await readAccountResponse(response)
      if (!response.ok) throw new Error(data.error || 'Could not sign in with a code.')
      if (verifying) {
        setAdminCodeMode(false)
        setAdminCodeEmail('')
        setAdminCode('')
        setAdminCodeNotice('')
        applyAuthenticatedUser(data.user)
      } else {
        setAdminCodeEmail(requestedEmail)
        setAdminCodeNotice(data.message)
      }
    } catch (error) {
      setAuthMessage(error.message)
    } finally {
      setAuthBusy(false)
    }
  }

  const handleSignIn = useCallback(
    async (e) => {
      e.preventDefault()
      const emailError = validateEmail(email)
      const passwordError = password ? '' : VALIDATION_MESSAGES.PASSWORD_REQUIRED
      setSignInErrors({ email: emailError, password: passwordError })
      if (emailError || passwordError) return
      setAuthBusy(true)
      setAuthMessage('')
      setResetSuccess('')
      try {
        const response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ email, password }),
        })
        const data = await readAccountResponse(response)
        if (!response.ok) throw new Error(data.error || 'Sign in failed.')
        setPassword('')
        applyAuthenticatedUser(data.user)
      } catch (error) {
        setAuthMessage(error.message)
      } finally {
        setAuthBusy(false)
      }
    },
    [email, password, applyAuthenticatedUser],
  )

  const handleSignUpEmailSubmit = useCallback(async () => {
    const emailError = validateEmail(signUpData.email)
    setSignUpErrors((prev) => ({ ...prev, email: emailError }))
    if (emailError) return
    setAuthBusy(true)
    setAuthMessage('')
    try {
      const response = await fetch('/api/auth/register/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: signUpData.email,
          role: signUpUserType === 'professor' ? 'lecturer' : signUpUserType,
        }),
      })
      const data = await readAccountResponse(response)
      if (data.resendAvailableAt) setSignUpResendAvailableAt(data.resendAvailableAt)
      if (!response.ok) throw new Error(data.error || 'Could not send verification code.')
      if (data.verificationRequired === false) {
        setRegistrationToken(data.registrationToken)
        setSignUpNotice('')
        setSignUpStep(3)
        return
      }

      setSignUpCodeExpiresAt(data.expiresAt)
      setSignUpResendAvailableAt(data.resendAvailableAt)
      setSignUpEmailVerificationCode(Array(VERIFICATION_CODE_LENGTH).fill(''))
      setSignUpErrors((prev) => ({ ...prev, code: '' }))
      setSignUpNotice(
        data.deliveryMode === 'local-test'
          ? 'Local test: read the code at http://127.0.0.1:8025.'
          : '',
      )
      setSignUpStep(2)
    } catch (error) {
      setAuthMessage(error.message)
    } finally {
      setAuthBusy(false)
    }
  }, [signUpData.email, signUpUserType])

  const handleSignUpCodeVerification = useCallback(async () => {
    const code = signUpEmailVerificationCode.join('')
    if (code.length !== VERIFICATION_CODE_LENGTH) {
      setSignUpErrors((prev) => ({
        ...prev,
        code: `Enter the ${VERIFICATION_CODE_LENGTH}-digit code.`,
      }))
      return
    }
    setAuthBusy(true)
    setAuthMessage('')
    try {
      const response = await fetch('/api/auth/register/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: signUpData.email, code }),
      })
      const data = await readAccountResponse(response)
      if (!response.ok) throw new Error(data.error || 'Verification failed.')
      setRegistrationToken(data.registrationToken)
      setSignUpEmailVerified(true)
      setSignUpStep(3)
    } catch (error) {
      setSignUpErrors((prev) => ({ ...prev, code: error.message }))
    } finally {
      setAuthBusy(false)
    }
  }, [signUpEmailVerificationCode, signUpData.email])

  const handleSignUp = useCallback(
    async (e) => {
      e.preventDefault()
      if (signUpStep === 1) return handleSignUpEmailSubmit()
      if (signUpStep === 2) return handleSignUpCodeVerification()
      const passwordError = validateNewPassword(signUpData.password)
      const confirmPasswordError =
        signUpData.password !== signUpData.confirmPassword
          ? VALIDATION_MESSAGES.PASSWORDS_MISMATCH
          : ''
      setSignUpErrors((prev) => ({
        ...prev,
        password: passwordError,
        confirmPassword: confirmPasswordError,
      }))
      if (passwordError || confirmPasswordError || !signUpEmailVerified) return
      setAuthBusy(true)
      setAuthMessage('')
      try {
        const response = await fetch('/api/auth/register/complete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            email: signUpData.email,
            registrationToken,
            firstName: signUpData.name,
            lastName: signUpData.surname,
            password: signUpData.password,
          }),
        })
        const data = await readAccountResponse(response)
        if (!response.ok) throw new Error(data.error || 'Registration failed.')
        setSignUpData({ name: '', surname: '', email: '', password: '', confirmPassword: '' })
        setSignUpEmailVerificationCode(Array(VERIFICATION_CODE_LENGTH).fill(''))
        setSignUpEmailVerified(false)
        setRegistrationToken('')
        setSignUpStep(1)
        applyAuthenticatedUser(data.user)
      } catch (error) {
        setAuthMessage(error.message)
      } finally {
        setAuthBusy(false)
      }
    },
    [
      signUpData,
      signUpStep,
      signUpEmailVerified,
      registrationToken,
      handleSignUpEmailSubmit,
      handleSignUpCodeVerification,
      applyAuthenticatedUser,
    ],
  )

  const createCodeInputHandler = useCallback((setCode, setErrors, codePrefix = 'code') => {
    return (index, value) => {
      if (value.length === VERIFICATION_CODE_LENGTH && /^\d+$/.test(value)) {
        setCode(value.split(''))
        document.getElementById(`${codePrefix}-${VERIFICATION_CODE_LENGTH - 1}`)?.focus()
        if (setErrors) {
          setErrors((prev) => ({ ...prev, code: '' }))
        }
        return
      }
      if (value.length > 1) {
        value = value.replace(/\D/g, '').slice(-1)
      }
      setCode((prev) => {
        const newCode = [...prev]
        newCode[index] = value.replace(/\D/g, '')
        return newCode
      })
      if (value && index < VERIFICATION_CODE_LENGTH - 1) {
        document.getElementById(`${codePrefix}-${index + 1}`)?.focus()
      }
      if (setErrors) {
        setErrors((prev) => ({ ...prev, code: '' }))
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

  const handleSignUpCodeInput = useCallback(
    (index, value) => {
      createCodeInputHandler(
        setSignUpEmailVerificationCode,
        setSignUpErrors,
        'signup-code',
      )(index, value)
    },
    [createCodeInputHandler],
  )

  const handleSignUpCodeKeyDown = useCallback(
    (index, e) => {
      createCodeKeyDownHandler(signUpEmailVerificationCode, 'signup-code')(index, e)
    },
    [createCodeKeyDownHandler, signUpEmailVerificationCode],
  )

  const handleForgotPasswordEmail = useCallback(
    async (e) => {
      e?.preventDefault()
      const emailError = validateEmail(forgotPasswordEmail)
      if (emailError) {
        setForgotPasswordErrors((prev) => ({ ...prev, email: emailError }))
        return
      }
      setAuthBusy(true)
      try {
        const response = await fetch('/api/auth/password-reset/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: forgotPasswordEmail }),
        })
        const data = await readAccountResponse(response)
        if (data.resendAvailableAt) setResetResendAvailableAt(data.resendAvailableAt)
        if (!response.ok) throw new Error(data.error || 'Could not send a reset code.')
        setResetCodeExpiresAt(data.expiresAt)
        setResetResendAvailableAt(data.resendAvailableAt)
        setResetNotice(
          data.deliveryMode === 'local-test'
            ? 'Local test: read the code at http://127.0.0.1:8025.'
            : '',
        )
        setVerificationCode(Array(VERIFICATION_CODE_LENGTH).fill(''))
        setForgotPasswordStep(2)
        setForgotPasswordErrors((prev) => ({ ...prev, email: '', code: '' }))
      } catch (error) {
        setForgotPasswordErrors((prev) => ({
          ...prev,
          [forgotPasswordStep === 2 ? 'code' : 'email']: error.message,
        }))
      } finally {
        setAuthBusy(false)
      }
    },
    [forgotPasswordEmail, forgotPasswordStep],
  )

  const handleCodeInput = useCallback(
    (index, value) => {
      createCodeInputHandler(setVerificationCode, setForgotPasswordErrors)(index, value)
    },
    [createCodeInputHandler],
  )

  const handleCodeVerification = useCallback(
    async (e) => {
      e.preventDefault()
      const enteredCode = verificationCode.join('')
      if (enteredCode.length !== VERIFICATION_CODE_LENGTH) {
        setForgotPasswordErrors((prev) => ({
          ...prev,
          code: VALIDATION_MESSAGES.CODE_INCOMPLETE,
        }))
        return
      }
      setAuthBusy(true)
      try {
        const response = await fetch('/api/auth/password-reset/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: forgotPasswordEmail, code: enteredCode }),
        })
        const data = await readAccountResponse(response)
        if (!response.ok) throw new Error(data.error || VALIDATION_MESSAGES.CODE_INVALID)
        setResetToken(data.resetToken)
        setForgotPasswordStep(3)
        setForgotPasswordErrors((prev) => ({ ...prev, code: '' }))
      } catch (error) {
        setForgotPasswordErrors((prev) => ({ ...prev, code: error.message }))
      } finally {
        setAuthBusy(false)
      }
    },
    [verificationCode, forgotPasswordEmail],
  )

  const handleNewPasswordSubmit = useCallback(
    async (e) => {
      e.preventDefault()
      const passwordError = validateNewPassword(newPassword)
      const confirmPasswordError = !confirmNewPassword
        ? VALIDATION_MESSAGES.CONFIRM_PASSWORD_REQUIRED
        : newPassword !== confirmNewPassword
          ? VALIDATION_MESSAGES.PASSWORDS_MISMATCH
          : ''
      setForgotPasswordErrors((prev) => ({
        ...prev,
        password: passwordError,
        confirmPassword: confirmPasswordError,
      }))
      if (!passwordError && !confirmPasswordError) {
        setAuthBusy(true)
        try {
          const response = await fetch('/api/auth/password-reset/complete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: forgotPasswordEmail, resetToken, newPassword }),
          })
          const data = await readAccountResponse(response)
          if (!response.ok) throw new Error(data.error || 'Could not reset password.')
          setResetSuccess('Sign in with your new password.')
          setCurrentPage(PAGES.SIGNIN)
          setForgotPasswordStep(1)
          setForgotPasswordEmail('')
          setVerificationCode(Array(VERIFICATION_CODE_LENGTH).fill(''))
          setNewPassword('')
          setConfirmNewPassword('')
          setForgotPasswordErrors({
            email: '',
            code: '',
            password: '',
            confirmPassword: '',
          })
          setResetToken('')
          setResetNotice('')
        } catch (error) {
          setForgotPasswordErrors((prev) => ({ ...prev, password: error.message }))
        } finally {
          setAuthBusy(false)
        }
      }
    },
    [newPassword, confirmNewPassword, forgotPasswordEmail, resetToken],
  )

  const handleCodeKeyDown = useCallback(
    (index, e) => {
      createCodeKeyDownHandler(verificationCode)(index, e)
    },
    [createCodeKeyDownHandler, verificationCode],
  )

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
    return messageDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: messageDate.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    })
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
    if ((!text && !messageMedia) || !selectedChat || sendingMessage) return

    const chat = chats.find((item) => item.id === selectedChat)
    if (!chat?.serverId) return
    setSendingMessage(true)
    try {
      const file = messageMedia
        ? await new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () =>
              resolve({
                name: messageMedia.name,
                type: messageMedia.type || 'application/octet-stream',
                dataUrl: String(reader.result).replace(
                  /^data:[^;]*;/,
                  `data:${messageMedia.type || 'application/octet-stream'};`,
                ),
              })
            reader.onerror = () => reject(new Error('Could not read this file.'))
            reader.readAsDataURL(messageMedia)
          })
        : null
      const response = await fetch(`/api/chats/${chat.serverId}/messages`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, file }),
      })
      const data = await readAccountResponse(response)
      if (!response.ok) throw new Error(data.error || 'Could not send message.')
      setChats((current) =>
        current.map((item) =>
          item.id === selectedChat
            ? {
                ...item,
                messages: [...item.messages, data.message],
                lastMessage: text || file.name,
                time: 'Just now',
              }
            : item,
        ),
      )
      setMessageInput('')
      setMessageMedia(null)
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setSendingMessage(false)
    }
  }, [messageInput, messageMedia, selectedChat, chats, sendingMessage, notify])

  const handleSharePostToChat = useCallback(
    async (post, recipientUserId) => {
      const response = await fetch(`/api/posts/${post.id}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientUserId }),
      })
      const data = await readAccountResponse(response)
      if (!response.ok) throw new Error(data.error || 'Could not share this post.')
      await reloadChats()
      setShowShareDialog(null)
      setChatFilter('All')
      setChatSearchQuery('')
      setSelectedChat(data.chatId)
      setActiveNav('messages')
    },
    [reloadChats],
  )

  const handleTogglePostLike = useCallback(async (post) => {
    const liked = Boolean(post.likedByMe)
    const response = await fetch(`/api/posts/${post.id}/like`, {
      method: liked ? 'DELETE' : 'POST',
      credentials: 'same-origin',
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Could not update this like.')
    setPosts((current) =>
      current.map((item) =>
        item.id === post.id ? { ...item, likedByMe: data.liked, likes: data.likes } : item,
      ),
    )
  }, [])

  const handleToggleSavePost = useCallback(
    async (post) => {
      const saved = post.authorId ? Boolean(post.savedByMe) : savedPosts.has(post.id)
      if (post.authorId) {
        const response = await fetch(`/api/posts/${post.id}/save`, {
          method: saved ? 'DELETE' : 'POST',
          credentials: 'same-origin',
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Could not update saved posts.')
        setPosts((current) =>
          current.map((item) => (item.id === post.id ? { ...item, savedByMe: data.saved } : item)),
        )
      }
      setSavedPosts((current) => {
        const next = new Set(current)
        if (saved) next.delete(post.id)
        else next.add(post.id)
        return next
      })
    },
    [savedPosts],
  )

  const handleMessageKeyPress = useCallback(
    (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleMessageSend()
      }
    },
    [handleMessageSend],
  )

  const handleMessageFileClick = useCallback(() => {
    messageFileInputRef.current?.click()
  }, [])

  const handleMessageFileChange = useCallback(
    (e) => {
      const file = e.target.files?.[0]
      if (file) {
        if (file.size > 20 * 1024 * 1024) notify('Attach a file under 20 MB.', 'error')
        else setMessageMedia(file)
      }
      e.target.value = ''
    },
    [notify],
  )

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

  // Open an existing conversation, or persist a private chat for an eligible person.
  const handleSelectUserFromSearch = useCallback(
    async (result) => {
      try {
        let chatId
        if (result.type === 'group') {
          chatId = `db-${result.id}`
          const response = await fetch(`/api/chats/${result.id}/restore`, {
            method: 'POST',
            credentials: 'same-origin',
          })
          if (!response.ok) throw new Error('Could not open this group chat.')
        } else {
          const existing = chats.find((chat) => !chat.isGroup && chat.recipientUserId === result.id)
          if (existing) {
            chatId = existing.id
          } else {
            const response = await fetch('/api/chats/private', {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ recipientUserId: result.id }),
            })
            const data = await response.json()
            if (!response.ok) throw new Error(data.error || 'Could not open chat.')
            chatId = data.chatId
          }
        }
        if (!chats.some((chat) => chat.id === chatId)) {
          const response = await fetch('/api/chats', { credentials: 'same-origin' })
          if (!response.ok) throw new Error('Could not load chat.')
          const data = await response.json()
          setChats(data.chats)
        }
        setSelectedChat(chatId)
        setChatFilter('All')
        setChatSearchQuery('')
        setShowSearchResults(false)
      } catch (error) {
        notify(error.message)
      }
    },
    [chats, notify],
  )

  // Filter chats based on selected filter
  const filteredChats = useMemo(() => {
    let filtered = chats

    switch (chatFilter) {
      case 'Unread':
        filtered = chats.filter((chat) => chat.unread && !chat.archived)
        break
      case 'Groups':
        filtered = chats.filter((chat) => chat.isGroup && !chat.archived)
        break
      case 'Archived':
        filtered = chats.filter((chat) => archivedChats.has(chat.id))
        break
      case 'All':
      default:
        filtered = chats.filter((chat) => !archivedChats.has(chat.id))
        break
    }

    // Sort: pinned first, then by time
    return filtered.sort((a, b) => {
      const aPinned = pinnedChats.has(a.id)
      const bPinned = pinnedChats.has(b.id)
      if (aPinned && !bPinned) return -1
      if (!aPinned && bPinned) return 1
      return (
        new Date(b.messages.at(-1)?.timestamp || 0) - new Date(a.messages.at(-1)?.timestamp || 0)
      )
    })
  }, [chats, chatFilter, archivedChats, pinnedChats])

  const saveChatPreference = async (chat, field) => {
    if (!chat?.serverId) return
    setShowChatMenu(false)
    try {
      const response = await fetch(`/api/chats/${chat.serverId}/preferences`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: !chat[field] }),
      })
      const data = await readAccountResponse(response)
      if (!response.ok) throw new Error(data.error || 'Could not save chat preferences.')
      setChats((current) =>
        current.map((item) => (item.id === chat.id ? { ...item, ...data.preferences } : item)),
      )
      if (field === 'archived' && data.preferences.archived) setSelectedChat(null)
    } catch (error) {
      notify(error.message)
    }
  }

  const handleDeleteChat = useCallback(async () => {
    if (!selectedChat) return
    if (selectedChat.startsWith('db-')) {
      try {
        const response = await fetch(`/api/chats/${selectedChat.slice(3)}`, {
          method: 'DELETE',
          credentials: 'same-origin',
        })
        if (!response.ok) throw new Error('Could not delete this chat.')
      } catch (error) {
        notify(error.message)
        return
      }
    }
    setChats((prevChats) => {
      const remainingChats = prevChats.filter((chat) => chat.id !== selectedChat)
      // Select first available chat or null
      if (remainingChats.length > 0) {
        setSelectedChat(remainingChats[0].id)
      } else {
        setSelectedChat(null)
      }
      return remainingChats
    })
    setShowChatMenu(false)
  }, [selectedChat, notify])

  const handleGroupExit = async (deleteForEveryone = false) => {
    if (!activeChat?.isGroup || !activeChat.serverId) return
    const action = deleteForEveryone ? 'Delete group for everyone' : 'Leave group'
    if (!(await askConfirm(`${action}?`, { label: deleteForEveryone ? 'Delete group' : 'Leave' })))
      return

    try {
      const response = await fetch(
        `/api/chats/${activeChat.serverId}/${deleteForEveryone ? 'group' : 'leave'}`,
        { method: deleteForEveryone ? 'DELETE' : 'POST', credentials: 'same-origin' },
      )
      const data = await readAccountResponse(response)
      if (!response.ok) throw new Error(data.error || `Could not ${action.toLowerCase()}.`)
      setChats((current) => current.filter((chat) => chat.id !== activeChat.id))
      setSelectedChat(null)
      setChatInfoOpen(false)
      setShowChatMenu(false)
      setMessageMedia(null)
    } catch (error) {
      notify(error.message, 'error')
    }
  }

  const handleBlockUser = useCallback(async () => {
    const targetId = activeChat?.recipientUserId
    if (!Number.isInteger(targetId)) return
    const existing = blockedUsers.find((item) => item.id === targetId)
    try {
      const response = await fetch(
        existing ? `/api/me/blocked-users/${targetId}` : '/api/me/blocked-users',
        {
          method: existing ? 'DELETE' : 'POST',
          credentials: 'same-origin',
          ...(existing
            ? {}
            : {
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: targetId }),
              }),
        },
      )
      const data = await readAccountResponse(response)
      if (!response.ok) throw new Error(data.error || 'Could not update blocked users.')
      const list = await fetch('/api/me/blocked-users', { credentials: 'same-origin' })
      const result = await readAccountResponse(list)
      if (!list.ok) throw new Error(result.error || 'Could not load blocked users.')
      setBlockedUsers(result.users)
      setShowChatMenu(false)
    } catch (error) {
      notify(error.message)
    }
  }, [activeChat, blockedUsers, notify])

  // Auto-scroll to bottom when new messages arrive
  const scrollToBottom = useCallback(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [])

  const latestMessageId = activeChat?.messages.at(-1)?.id
  useEffect(() => {
    scrollToBottom()
  }, [latestMessageId, selectedChat, scrollToBottom])

  // Effects

  // Prevent body scroll when modals are open
  useEffect(() => {
    if (showConnectionsModal) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [showConnectionsModal])

  // Handle Escape key to close modals
  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        if (showConnectionsModal) setShowConnectionsModal(false)
      }
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [showConnectionsModal])

  const handleDeleteAccount = async () => {
    if (!deleteAccountPassword || deleteAccountBusy) return
    setDeleteAccountBusy(true)
    setDeleteAccountError('')
    try {
      const response = await fetch('/api/me/account', {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: deleteAccountPassword }),
      })
      const data = await readAccountResponse(response)
      if (!response.ok) throw new Error(data.error || 'Could not delete account.')
      localStorage.clear()
      setSignedInUserId(null)
      setSettingsLoadedFor(null)
      setDeleteAccountPassword('')
      setCurrentPage(PAGES.SIGNIN)
      setResetSuccess('Your account has been deleted. Shared content now shows Deleted User.')
    } catch (error) {
      setDeleteAccountError(error.message)
    } finally {
      setDeleteAccountBusy(false)
    }
  }

  function renderPostCard(post) {
    return (
      <PostCard
        key={post.id}
        post={post}
        currentUserId={signedInUserId}
        currentUserAvatar={profilePhoto}
        focused={focusedPostId === post.id}
        menuOpen={openPostMenu === post.id}
        copied={copiedPostId === post.id}
        commentsOpen={openComments.has(post.id)}
        shareOpen={showShareDialog === post.id}
        ShareDialog={ShareToChatDialog}
        onMenu={() => setOpenPostMenu((current) => (current === post.id ? null : post.id))}
        onSave={() => {
          handleToggleSavePost(post)
            .then(() => setOpenPostMenu(null))
            .catch((error) => notify(error.message))
        }}
        onCopy={() => {
          navigator.clipboard
            .writeText(`${window.location.origin}/#post-${post.id}`)
            .then(() => setCopiedPostId(post.id))
            .catch(() => notify('Could not copy the link.'))
        }}
        onReport={() => {
          setReportPostId(post.id)
          setOpenPostMenu(null)
        }}
        onDelete={async () => {
          if (
            !(await askConfirm('Are you sure you want to delete this post?', { label: 'Delete' }))
          )
            return

          try {
            const response = await fetch(`/api/posts/${post.id}`, {
              method: 'DELETE',
              credentials: 'same-origin',
            })
            if (!response.ok) throw new Error('Could not delete this post.')
            setPosts((current) => current.filter((item) => item.id !== post.id))
            setOpenPostMenu(null)
          } catch (error) {
            notify(error.message)
          }
        }}
        onLike={() => handleTogglePostLike(post).catch((error) => notify(error.message))}
        onComments={() => {
          setOpenComments((current) => {
            const next = new Set(current)
            if (next.has(post.id)) next.delete(post.id)
            else next.add(post.id)
            return next
          })
        }}
        onCommentAdded={(delta) => {
          setPosts((current) =>
            current.map((item) =>
              item.id === post.id
                ? {
                    ...item,
                    comments: Math.max(0, item.comments + delta),
                    commentedByMe: delta > 0 ? true : item.commentedByMe,
                  }
                : item,
            ),
          )
          if (delta > 0) {
            setCommentedPosts((current) => new Set([...current, post.id]))
            setPostInteractionTimestamps((current) => ({ ...current, [post.id]: Date.now() }))
          } else {
            fetch(`/api/posts/${post.id}`, { credentials: 'same-origin' })
              .then((response) => (response.ok ? response.json() : null))
              .then((data) => {
                if (!data?.post) return
                setPosts((current) =>
                  current.map((item) => (item.id === post.id ? { ...item, ...data.post } : item)),
                )
                setCommentedPosts((current) => {
                  const next = new Set(current)
                  if (data.post.commentedByMe) next.add(post.id)
                  else next.delete(post.id)
                  return next
                })
              })
              .catch(() => {})
          }
        }}
        onShare={() => setShowShareDialog(post.id)}
        onSendShare={handleSharePostToChat}
        onCloseShare={() => setShowShareDialog(null)}
        onQuizSubmitted={(updatedPost) =>
          setPosts((current) => current.map((item) => (item.id === post.id ? updatedPost : item)))
        }
        onOpenProfile={(userId) => {
          setViewingUserId(userId)
          setActiveNav('profile')
        }}
      />
    )
  }

  // Get the user data to display (either current user or viewed user)
  const displayedUser = useMemo(() => {
    if (!viewingUserId) {
      return {
        ...accountData,
        role: userType,
        avatar: profilePhoto,
        connections: profileConnectionCount ?? '…',
        postsCount: posts.filter((post) => post.authorId === signedInUserId).length,
      }
    }

    const user =
      viewedProfile?.id === viewingUserId
        ? viewedProfile
        : connectionsList.find((person) => person.id === viewingUserId)
    const chatProfile = chats.find((chat) => chat.recipientUserId === viewingUserId)
    if (user || chatProfile) {
      const role = user?.role || chatProfile?.role || ''
      const isLecturer = String(role).toLowerCase() === 'lecturer'
      return {
        name: user?.name || chatProfile?.name || '',
        surname: user?.surname || '',
        email: user?.email || chatProfile?.email || '',
        groupId: isLecturer
          ? user?.department || chatProfile?.groupName || ''
          : user?.groupName || chatProfile?.groupName || '',
        role,
        info: '',
        avatar: user?.avatar || chatProfile?.avatar || '/assets/images/student.png',
        posts: [],
        connections: user?.connectionCount ?? '…',
        postsCount: posts.filter((post) => post.authorId === viewingUserId).length,
      }
    }
    return {
      name: '',
      surname: '',
      email: '',
      groupId: '',
      role: '',
      info: '',
      avatar: '/assets/images/student.png',
      posts: [],
      connections: '…',
      postsCount: 0,
    }
  }, [
    viewingUserId,
    accountData,
    profilePhoto,
    profileConnectionCount,
    connectionsList,
    viewedProfile,
    chats,
    posts,
    signedInUserId,
    userType,
  ])

  const actualUnreadCount = unreadNotificationCount

  // Render Dashboard
  if (currentPage === PAGES.DASHBOARD) {
    // Render Admin Dashboard
    if (userType === 'admin') {
      // Handler functions
      const handleArchiveUser = async (userId) => {
        if (
          await askConfirm(
            'Are you sure you want to archive this user? They will be moved to archived accounts.',
            { label: 'Archive' },
          )
        ) {
          updateAdminData(`users/${userId}/account`, 'PATCH', { action: 'archive' })
        }
      }

      const handleUnarchiveUser = (userId) => {
        updateAdminData(`users/${userId}/account`, 'PATCH', { action: 'unarchive' })
      }

      const handleGraduateUser = (userId) => {
        setSelectedUser(adminUsers.find((u) => u.id === userId))
        setShowGraduationModal(true)
      }

      const handleSetGraduationDate = () => {
        if (selectedUser && graduationDate) {
          updateAdminData(`users/${selectedUser.id}/account`, 'PATCH', {
            action: 'graduate',
            graduationDate,
          })
          setShowGraduationModal(false)
          setGraduationDate('')
          setSelectedUser(null)
        }
      }

      const handleSuspendUser = (userId) => {
        updateAdminData(`users/${userId}/account`, 'PATCH', { action: 'suspend' })
      }

      const handleActivateUser = (userId) => {
        updateAdminData(`users/${userId}/account`, 'PATCH', { action: 'activate' })
      }

      const handleVerifyUser = (userId) => {
        updateAdminData(`users/${userId}/account`, 'PATCH', { action: 'verify' })
      }

      const updateReport = async (reportId, action) => {
        try {
          const response = await fetch(`/api/admin/reports/${reportId}`, {
            method: 'PATCH',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action }),
          })
          const data = await response.json()
          if (!response.ok) throw new Error(data.error || 'Could not update report.')
          setReportedContent((current) =>
            current.map((report) =>
              report.id === reportId ? { ...report, status: data.status } : report,
            ),
          )
        } catch (error) {
          notify(error.message)
        }
      }
      const handleRemoveContent = (reportId) => updateReport(reportId, 'remove')
      const handleDismissReport = (reportId) => updateReport(reportId, 'dismiss')

      const filteredUsers = adminUsers.filter((user) => {
        if (userFilter === 'all') return !user.archived
        if (userFilter === 'student') return user.roles.includes('student') && !user.archived
        if (userFilter === 'professor') return user.roles.includes('lecturer') && !user.archived
        if (userFilter === 'active') return user.status === 'active' && !user.archived
        if (userFilter === 'suspended') return user.status === 'suspended' && !user.archived
        if (userFilter === 'unverified') return !user.verified && !user.archived
        if (userFilter === 'archived') return user.archived
        if (userFilter === 'graduated') return user.graduationDate !== null
        return true
      })

      const filteredReports = reportedContent.filter((report) => {
        if (contentFilter === 'all') return true
        if (contentFilter === 'closed') return report.status !== 'pending'
        return report.status === contentFilter
      })

      const getAdminNavIcon = (nav) => {
        const iconMap = {
          overview: 'home',
          users: 'user',
          reported_content: 'report',
          system_settings: 'globe',
          settings: 'settings',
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
                  <img
                    src="/assets/images/Polytech_Logo.png"
                    alt="NPUA Logo"
                    className="logo-image"
                  />
                </button>
                <span className="admin-badge">Admin Panel</span>
              </div>
              <nav className="nav-icons" aria-label="Admin navigation">
                {ADMIN_NAV_ITEMS.map((nav) => (
                  <button
                    key={nav}
                    className={`nav-icon ${adminActiveNav === nav ? 'active' : ''}`}
                    onClick={() => setAdminActiveNav(nav)}
                    aria-label={nav.replace('_', ' ')}
                    aria-current={adminActiveNav === nav ? 'page' : undefined}
                    title={nav.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                  >
                    <img
                      src={`/assets/icons/${getAdminNavIcon(nav)}.svg`}
                      alt={nav.replace('_', ' ')}
                      width="28"
                      height="28"
                    />
                  </button>
                ))}
                <button
                  className="nav-icon logout-btn"
                  onClick={() => {
                    handleLogout()
                  }}
                  aria-label="Logout"
                >
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M17 7L15.59 8.41L18.17 11H8V13H18.17L15.59 15.59L17 17L22 12L17 7ZM4 5H12V3H4C2.9 3 2 3.9 2 5V19C2 20.1 2.9 21 4 21H12V19H4V5Z"
                      fill="white"
                    />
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
                          <path
                            d="M16 7C16 9.20914 14.2091 11 12 11C9.79086 11 8 9.20914 8 7C8 4.79086 9.79086 3 12 3C14.2091 3 16 4.79086 16 7Z"
                            fill="currentColor"
                          />
                          <path
                            d="M12 14C8.13401 14 5 17.134 5 21H19C19 17.134 15.866 14 12 14Z"
                            fill="currentColor"
                          />
                        </svg>
                      </div>
                      <div className="stat-content">
                        <h3>{adminUsers.filter((u) => !u.archived).length}</h3>
                        <p>Total Users</p>
                        <span className="stat-detail">
                          {
                            adminUsers.filter((u) => u.roles.includes('student') && !u.archived)
                              .length
                          }{' '}
                          students,{' '}
                          {
                            adminUsers.filter((u) => u.roles.includes('lecturer') && !u.archived)
                              .length
                          }{' '}
                          professors
                        </span>
                      </div>
                    </div>

                    <div className="admin-stat-card">
                      <div className="stat-icon active-icon">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                          <path
                            d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"
                            fill="currentColor"
                          />
                        </svg>
                      </div>
                      <div className="stat-content">
                        <h3>
                          {adminUsers.filter((u) => u.status === 'active' && !u.archived).length}
                        </h3>
                        <p>Active Users</p>
                        <span className="stat-detail">
                          {adminUsers.filter((u) => u.status === 'suspended' && !u.archived).length}{' '}
                          suspended
                        </span>
                      </div>
                    </div>

                    <div className="admin-stat-card">
                      <div className="stat-icon report-icon">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                          <path
                            d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"
                            fill="currentColor"
                          />
                        </svg>
                      </div>
                      <div className="stat-content">
                        <h3>{reportedContent.filter((r) => r.status === 'pending').length}</h3>
                        <p>Pending Reports</p>
                        <span className="stat-detail">{reportedContent.length} total reports</span>
                      </div>
                    </div>

                    <div className="admin-stat-card">
                      <div className="stat-icon resource-icon">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                          <path
                            d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"
                            fill="currentColor"
                          />
                        </svg>
                      </div>
                      <div className="stat-content">
                        <h3>{adminUsers.filter((u) => u.verified && !u.archived).length}</h3>
                        <p>Verified Users</p>
                        <span className="stat-detail">
                          {adminUsers.filter((u) => !u.verified && !u.archived).length} unverified
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {adminDataError && (
                <p className="form-error" role="alert">
                  {adminDataError}
                </p>
              )}

              {adminActiveNav === 'users' && (
                <div className="admin-section">
                  <h2 className="admin-section-title">User Management</h2>
                  <div className="admin-toolbar">
                    <div className="admin-filters">
                      {[
                        'all',
                        'student',
                        'professor',
                        'active',
                        'suspended',
                        'unverified',
                        'archived',
                        'graduated',
                      ].map((filter) => (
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
                        {filteredUsers.map((user) => (
                          <tr key={user.id}>
                            <td>
                              {user.name} {user.surname}
                            </td>
                            <td>{user.email}</td>
                            <td>
                              {user.roles.map((role) => (
                                <span key={role} className={`user-type-badge ${role}`}>
                                  {role}
                                </span>
                              ))}
                            </td>
                            <td>
                              {user.roles.includes('student') && (
                                <select
                                  className="config-input admin-assignment-select"
                                  aria-label={`Academic group for ${user.name} ${user.surname}`}
                                  value={user.groupIdValue ?? ''}
                                  onChange={(event) =>
                                    updateAdminData(`users/${user.id}/student-group`, 'PATCH', {
                                      groupId: event.target.value
                                        ? Number(event.target.value)
                                        : null,
                                    })
                                  }
                                >
                                  <option value="">No group assigned</option>
                                  {platformGroups.map((group) => (
                                    <option key={group.id} value={group.id}>
                                      {group.name}
                                    </option>
                                  ))}
                                </select>
                              )}
                              {user.roles.includes('lecturer') && (
                                <select
                                  className="config-input admin-assignment-select"
                                  aria-label={`Department for ${user.name} ${user.surname}`}
                                  value={user.departmentId ?? ''}
                                  onChange={(event) =>
                                    updateAdminData(
                                      `users/${user.id}/lecturer-department`,
                                      'PATCH',
                                      {
                                        departmentId: event.target.value
                                          ? Number(event.target.value)
                                          : null,
                                      },
                                    )
                                  }
                                >
                                  <option value="">No department assigned</option>
                                  {platformDepartments.map((department) => (
                                    <option key={department.id} value={department.id}>
                                      {department.name}
                                    </option>
                                  ))}
                                </select>
                              )}
                              {!user.roles.includes('student') &&
                                !user.roles.includes('lecturer') &&
                                user.roles.includes('admin') &&
                                ADMIN_DEPARTMENT_LABEL}
                            </td>
                            <td>
                              <span className={`status-badge ${user.status}`}>{user.status}</span>
                              {user.archived && (
                                <span
                                  className="status-badge archived"
                                  style={{ marginLeft: '0.5rem' }}
                                >
                                  Archived
                                </span>
                              )}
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
                                {user.roles.includes('student') &&
                                  !user.archived &&
                                  !user.graduationDate && (
                                    <button
                                      className="action-btn graduate-btn"
                                      onClick={() => handleGraduateUser(user.id)}
                                    >
                                      Graduate
                                    </button>
                                  )}
                                {user.roles.includes('student') && !user.archived && (
                                  <button
                                    className="action-btn archive-btn"
                                    onClick={() => handleArchiveUser(user.id)}
                                  >
                                    Archive
                                  </button>
                                )}
                                {user.roles.includes('student') && user.archived && (
                                  <button
                                    className="action-btn unarchive-btn"
                                    onClick={() => handleUnarchiveUser(user.id)}
                                  >
                                    Unarchive
                                  </button>
                                )}
                                {user.status === 'active' ? (
                                  <button
                                    className="action-btn suspend-btn"
                                    onClick={() => handleSuspendUser(user.id)}
                                  >
                                    Suspend
                                  </button>
                                ) : (
                                  <button
                                    className="action-btn activate-btn"
                                    onClick={() => handleActivateUser(user.id)}
                                  >
                                    Activate
                                  </button>
                                )}
                                {!user.verified && (
                                  <button
                                    className="action-btn verify-btn"
                                    onClick={() => handleVerifyUser(user.id)}
                                  >
                                    Verify
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                        {filteredUsers.length === 0 && (
                          <tr>
                            <td colSpan="8">No users match this filter.</td>
                          </tr>
                        )}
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
                      {['pending', 'closed', 'all'].map((filter) => (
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
                      filteredReports.map((report) => (
                        <div key={report.id} className="report-card">
                          <div className="report-header">
                            <span className={`report-type ${report.type}`}>
                              {report.type.toUpperCase()}
                            </span>
                            <span className={`report-status ${report.status}`}>
                              {report.status.toUpperCase()}
                            </span>
                          </div>
                          <div className="report-content">
                            <p>
                              <strong>Content ID:</strong> #{report.contentId}
                            </p>
                            <p>
                              <strong>Author:</strong> {report.author}
                            </p>
                            <p>
                              <strong>Reported by:</strong> {report.reportedBy}
                            </p>
                            <p>
                              <strong>Reason:</strong> {report.reason}
                            </p>
                            {report.description && (
                              <p>
                                <strong>Details:</strong> {report.description}
                              </p>
                            )}
                            <p>
                              <strong>Date:</strong> {report.date}
                            </p>
                            {report.content && (
                              <div
                                className="report-preview"
                                style={{
                                  marginTop: '1rem',
                                  padding: '1rem',
                                  background: '#f5f5f5',
                                  borderRadius: '8px',
                                }}
                              >
                                <p>
                                  <strong>Content Preview:</strong>
                                </p>
                                <p className="report-content-text" style={{ marginTop: '0.5rem' }}>
                                  {report.content}
                                </p>
                              </div>
                            )}
                          </div>
                          <div className="report-actions">
                            <button
                              className="action-btn view-btn"
                              onClick={() => {
                                setSelectedReport(report)
                              }}
                            >
                              View Details
                            </button>
                            {report.status === 'pending' && (
                              <>
                                <button
                                  className="action-btn remove-btn"
                                  onClick={async () => {
                                    if (
                                      await askConfirm(
                                        'Are you sure you want to remove this content? This action cannot be undone.',
                                        { label: 'Remove' },
                                      )
                                    ) {
                                      handleRemoveContent(report.id)
                                    }
                                  }}
                                >
                                  Remove Content
                                </button>
                                <button
                                  className="action-btn dismiss-btn"
                                  onClick={() => {
                                    handleDismissReport(report.id)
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

                  <AdminAcademicSection
                    departments={platformDepartments}
                    subjects={platformSubjects}
                    groups={platformGroups}
                    assignments={teachingAssignments}
                    lecturers={adminUsers.filter((user) => user.roles.includes('lecturer'))}
                    onChange={updateAdminData}
                  />

                  {/* Security Settings */}
                  <div className="config-section" style={{ marginBottom: '2rem' }}>
                    <h3>Security Settings</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div className="config-item">
                        <label className="config-toggle">
                          <input
                            type="checkbox"
                            checked={securitySettings?.requireEmailVerification ?? true}
                            disabled={!securitySettings || securitySaving}
                            onChange={(event) =>
                              saveSecuritySetting({
                                requireEmailVerification: event.target.checked,
                              })
                            }
                          />
                          <span className="toggle-slider"></span>
                          <span>Require Email Verification</span>
                        </label>
                      </div>
                      <div className="form-field">
                        <label
                          htmlFor="session-timeout"
                          style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}
                        >
                          Session Timeout (minutes)
                        </label>
                        <input
                          type="number"
                          id="session-timeout"
                          className="form-input"
                          value={sessionTimeout}
                          disabled={!securitySettings || securitySaving}
                          onChange={(event) => setSessionTimeout(event.target.value)}
                          onBlur={commitSessionTimeout}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') event.currentTarget.blur()
                          }}
                          min="5"
                          max="1440"
                        />
                        <p style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#666' }}>
                          Session will timeout after {securitySettings?.sessionTimeoutMinutes ?? 30}{' '}
                          minutes of inactivity
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {adminActiveNav === 'settings' && (
                <div className="settings-container">
                  <aside className="settings-sidebar">
                    <h2 className="settings-title">Admin Settings</h2>
                    <nav
                      className="settings-nav"
                      role="navigation"
                      aria-label="Admin settings navigation"
                    >
                      {SETTINGS_CATEGORIES.filter((category) => category.id !== 'privacy').map(
                        (category) => (
                          <button
                            key={category.id}
                            className={`settings-nav-item ${
                              adminSelectedSetting === category.id ? 'active' : ''
                            }`}
                            onClick={() => {
                              setAdminSelectedSetting(category.id)
                              setAdminSecuritySubPage(null)
                            }}
                            aria-current={adminSelectedSetting === category.id ? 'page' : undefined}
                          >
                            <img
                              src={`/assets/icons/${category.icon}.svg`}
                              alt=""
                              width="20"
                              height="20"
                              aria-hidden="true"
                            />
                            <span>{category.name}</span>
                          </button>
                        ),
                      )}
                    </nav>
                  </aside>
                  <main className="settings-content">
                    {adminSelectedSetting === 'account' && (
                      <div className="settings-section">
                        <h3 className="settings-section-title">Account Information</h3>
                        <p className="settings-section-description">
                          Update your admin account information and profile details.
                        </p>
                        <div className="settings-profile-section">
                          <div className="settings-profile-avatar">
                            <img
                              src={profilePhoto}
                              alt="Admin Profile"
                              className="settings-avatar-img"
                            />
                            <input
                              type="file"
                              ref={adminFileInputRef}
                              accept="image/jpeg,image/png,image/gif,image/webp"
                              onChange={handleProfilePhotoChange}
                              style={{ display: 'none' }}
                              aria-label="Upload profile picture"
                            />
                            <button
                              className="settings-avatar-change"
                              aria-label="Change profile picture"
                              onClick={() => adminFileInputRef.current?.click()}
                              disabled={profilePhotoBusy}
                            >
                              <img
                                src="/assets/icons/camera.svg"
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
                              <label htmlFor="admin-settings-name" className="settings-label">
                                Name
                              </label>
                              <input
                                type="text"
                                id="admin-settings-name"
                                className="settings-input"
                                value={adminAccountData.name}
                                onChange={(e) =>
                                  setAdminAccountData((prev) => ({ ...prev, name: e.target.value }))
                                }
                                placeholder="Enter your first name"
                              />
                            </div>
                            <div className="settings-field">
                              <label htmlFor="admin-settings-surname" className="settings-label">
                                Surname
                              </label>
                              <input
                                type="text"
                                id="admin-settings-surname"
                                className="settings-input"
                                value={adminAccountData.surname}
                                onChange={(e) =>
                                  setAdminAccountData((prev) => ({
                                    ...prev,
                                    surname: e.target.value,
                                  }))
                                }
                                placeholder="Enter your last name"
                              />
                            </div>
                            <div className="settings-field">
                              <label htmlFor="admin-settings-email" className="settings-label">
                                Email
                              </label>
                              <input
                                type="email"
                                id="admin-settings-email"
                                className="settings-input"
                                value={adminAccountData.email}
                                readOnly
                                placeholder="your.email@polytechnic.am"
                              />
                            </div>
                            <div className="settings-field">
                              <label className="subjects-label" htmlFor="admin-settings-department">
                                Department:
                              </label>
                              <input
                                type="text"
                                id="admin-settings-department"
                                className="settings-input"
                                value={adminAccountData.department || 'Not assigned'}
                                readOnly
                              />
                            </div>
                            <div className="settings-field">
                              <label htmlFor="admin-settings-info" className="settings-label">
                                Info
                              </label>
                              <input
                                type="text"
                                id="admin-settings-info"
                                className="settings-input"
                                value={adminAccountData.info || ''}
                                onChange={(e) => {
                                  const value = e.target.value.slice(0, 50)
                                  setAdminAccountData((prev) => ({ ...prev, info: value }))
                                }}
                                maxLength={50}
                                placeholder="Enter additional information"
                              />
                              <span className="settings-char-count">
                                {adminAccountData.info?.length || 0}/50
                              </span>
                            </div>
                            <div className="settings-actions">
                              <button
                                className="settings-save-btn"
                                onClick={() =>
                                  saveOwnProfile(adminAccountData)
                                    .then(() => notify('Account information saved successfully!'))
                                    .catch((error) => notify(error.message))
                                }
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
                        <p className="settings-section-description">
                          Manage your account security and data.
                        </p>
                        <div className="settings-options-list">
                          <button
                            className="settings-option-item"
                            onClick={() => setAdminSecuritySubPage('password')}
                          >
                            <span>Change Password</span>
                            <svg
                              width="16"
                              height="16"
                              viewBox="0 0 24 24"
                              fill="none"
                              aria-hidden="true"
                            >
                              <path
                                d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z"
                                fill="#666"
                              />
                            </svg>
                          </button>
                          <button
                            className="settings-option-item"
                            onClick={() => setAdminSecuritySubPage('sessions')}
                          >
                            <span>Active Sessions</span>
                            <svg
                              width="16"
                              height="16"
                              viewBox="0 0 24 24"
                              fill="none"
                              aria-hidden="true"
                            >
                              <path
                                d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z"
                                fill="#666"
                              />
                            </svg>
                          </button>
                          <button
                            className="settings-option-item settings-danger-option"
                            onClick={() => {
                              setDeleteAccountPassword('')
                              setDeleteAccountError('')
                              setCurrentPage(PAGES.DELETE_ACCOUNT_CONFIRM)
                            }}
                          >
                            <span>Delete Account</span>
                            <svg
                              width="16"
                              height="16"
                              viewBox="0 0 24 24"
                              fill="none"
                              aria-hidden="true"
                            >
                              <path
                                d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z"
                                fill="#d32f2f"
                              />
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
                          <svg
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              d="M15.41 7.41L14 6L8 12L14 18L15.41 16.59L10.83 12L15.41 7.41Z"
                              fill="#666"
                            />
                          </svg>
                          Back
                        </button>
                        <h3 className="settings-section-title">Change Password</h3>
                        <p className="settings-section-description">
                          Update your password to keep your account secure.
                        </p>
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
                            hint={PASSWORD_POLICY_HINT}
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
                              onClick={async () => {
                                if (!adminSettingsCurrentPassword) {
                                  setAdminSettingsPasswordError('Current password is required')
                                  return
                                }
                                if (adminSettingsNewPassword !== adminSettingsConfirmPassword) {
                                  setAdminSettingsPasswordError('New passwords do not match')
                                  return
                                }
                                const passwordError = validateNewPassword(adminSettingsNewPassword)
                                if (passwordError) {
                                  setAdminSettingsPasswordError(passwordError)
                                  return
                                }
                                try {
                                  await changeOwnPassword(
                                    adminSettingsCurrentPassword,
                                    adminSettingsNewPassword,
                                  )
                                } catch (error) {
                                  setAdminSettingsPasswordError(error.message)
                                  return
                                }
                                notify('Password changed successfully!')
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
                          <svg
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              d="M15.41 7.41L14 6L8 12L14 18L15.41 16.59L10.83 12L15.41 7.41Z"
                              fill="#666"
                            />
                          </svg>
                          Back
                        </button>
                        <h3 className="settings-section-title">Active Sessions</h3>
                        <p className="settings-section-description">
                          Manage devices where you're currently signed in. Sign out from any device
                          you don't recognize.
                        </p>
                        <div className="active-sessions-list">
                          {activeSessions.map((session) => (
                            <div key={session.id} className="active-session-item">
                              <div className="session-info">
                                <div className="session-device-icon">
                                  {session.device.includes('Chrome') ? (
                                    <img
                                      src="/assets/icons/chrome.svg"
                                      alt="Chrome"
                                      width="24"
                                      height="24"
                                    />
                                  ) : session.device.includes('Safari') ? (
                                    <img
                                      src="/assets/images/safari-icon.png"
                                      alt="Safari"
                                      width="24"
                                      height="24"
                                    />
                                  ) : (
                                    <img
                                      src="/assets/icons/firefox.svg"
                                      alt="Firefox"
                                      width="24"
                                      height="24"
                                    />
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
                                  onClick={async () => {
                                    if (
                                      await askConfirm(`Sign out from ${session.device}?`, {
                                        label: 'Sign out',
                                      })
                                    ) {
                                      try {
                                        await revokeSession(session.id)
                                      } catch (error) {
                                        notify(error.message)
                                      }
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
                            onClick={async () => {
                              if (
                                await askConfirm('Sign out from all other devices?', {
                                  label: 'Sign out',
                                })
                              ) {
                                try {
                                  await revokeOtherSessions()
                                } catch (error) {
                                  notify(error.message)
                                }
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
                        <p className="settings-section-description">
                          Manage how and when you receive notifications.
                        </p>

                        <div className="notification-section-group">
                          <h4 className="notification-group-title">General Notifications</h4>
                          <div className="settings-notifications-list">
                            <div className="settings-notification-item">
                              <div className="notification-item-info">
                                <h4 className="notification-item-title">Push Notifications</h4>
                                <p className="notification-item-desc">
                                  Receive browser push notifications
                                </p>
                              </div>
                              <label className="settings-toggle">
                                <input
                                  type="checkbox"
                                  checked={
                                    pushOnDevice && adminNotificationSettings.pushNotifications
                                  }
                                  onChange={async (event) => {
                                    const enabled = event.target.checked
                                    try {
                                      if (enabled) await enableBrowserPush()
                                      else await disableBrowserPush()
                                      setPushOnDevice(enabled)
                                      setAdminNotificationSettings((current) => ({
                                        ...current,
                                        pushNotifications: enabled,
                                      }))
                                    } catch (error) {
                                      notify(error.message)
                                    }
                                  }}
                                />
                                <span className="toggle-slider"></span>
                              </label>
                            </div>
                            <div className="settings-notification-item">
                              <div className="notification-item-info">
                                <h4 className="notification-item-title">Quiet Hours</h4>
                                <p className="notification-item-desc">
                                  Mute notifications during specified hours
                                </p>
                              </div>
                              <label className="settings-toggle">
                                <input
                                  type="checkbox"
                                  checked={adminNotificationSettings.quietHours}
                                  onChange={(e) =>
                                    setAdminNotificationSettings((prev) => ({
                                      ...prev,
                                      quietHours: e.target.checked,
                                    }))
                                  }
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
                                    onChange={(e) =>
                                      setAdminNotificationSettings((prev) => ({
                                        ...prev,
                                        quietHoursStart: e.target.value,
                                      }))
                                    }
                                  />
                                </div>
                                <div className="settings-field">
                                  <label className="settings-label">To</label>
                                  <input
                                    type="time"
                                    className="settings-input"
                                    value={adminNotificationSettings.quietHoursEnd}
                                    onChange={(e) =>
                                      setAdminNotificationSettings((prev) => ({
                                        ...prev,
                                        quietHoursEnd: e.target.value,
                                      }))
                                    }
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
                                <p className="notification-item-desc">
                                  When content is reported by users
                                </p>
                              </div>
                              <label className="settings-toggle">
                                <input
                                  type="checkbox"
                                  checked={adminNotificationSettings.userReports}
                                  onChange={(e) =>
                                    setAdminNotificationSettings((prev) => ({
                                      ...prev,
                                      userReports: e.target.checked,
                                    }))
                                  }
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
                                  onChange={(e) =>
                                    setAdminNotificationSettings((prev) => ({
                                      ...prev,
                                      userRegistrations: e.target.checked,
                                    }))
                                  }
                                />
                                <span className="toggle-slider"></span>
                              </label>
                            </div>
                            <div className="settings-notification-item">
                              <div className="notification-item-info">
                                <h4 className="notification-item-title">Content Moderation</h4>
                                <p className="notification-item-desc">
                                  Updates on content moderation actions
                                </p>
                              </div>
                              <label className="settings-toggle">
                                <input
                                  type="checkbox"
                                  checked={adminNotificationSettings.contentModeration}
                                  onChange={(e) =>
                                    setAdminNotificationSettings((prev) => ({
                                      ...prev,
                                      contentModeration: e.target.checked,
                                    }))
                                  }
                                />
                                <span className="toggle-slider"></span>
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {adminSelectedSetting === 'preferences' && (
                      <div className="settings-section">
                        <h3 className="settings-section-title">Preferences</h3>
                        <p className="settings-section-description">
                          Customize your experience on NPUAverse.am
                        </p>

                        <div className="notification-section-group">
                          <h4 className="notification-group-title">Language & Region</h4>
                          <div className="settings-notifications-list">
                            <div className="settings-notification-item">
                              <div className="notification-item-info">
                                <h4 className="notification-item-title">Language</h4>
                                <p className="notification-item-desc">
                                  Choose your preferred language
                                </p>
                              </div>
                              <select
                                className="settings-select"
                                value={adminPreferences.language}
                                onChange={(e) =>
                                  setAdminPreferences((prev) => ({
                                    ...prev,
                                    language: e.target.value,
                                  }))
                                }
                              >
                                <option value="en">English</option>
                                <option value="hy">Հայերեն (Armenian)</option>
                                <option value="ru">Русский (Russian)</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {adminSelectedSetting === 'help' && (
                      <div className="settings-section">
                        <h3 className="settings-section-title">Help & Support</h3>
                        <p className="settings-section-description">
                          Find answers to common questions and get support.
                        </p>
                        <div className="help-content">
                          <div className="help-section">
                            <h4 className="help-section-title">Frequently Asked Questions</h4>
                            <div className="help-faq-list">
                              <div className="help-faq-item">
                                <h5 className="help-faq-question">How do I manage users?</h5>
                                <p className="help-faq-answer">
                                  Go to the Users section in the admin panel to view, suspend,
                                  verify, or archive user accounts.
                                </p>
                              </div>
                              <div className="help-faq-item">
                                <h5 className="help-faq-question">
                                  How do I moderate reported content?
                                </h5>
                                <p className="help-faq-answer">
                                  Go to the Reported Content section to review and take action on
                                  content that has been reported by users.
                                </p>
                              </div>
                            </div>
                          </div>
                          <div className="help-section">
                            <h4 className="help-section-title">Contact Support</h4>
                            <div className="help-contact-options">
                              <a href="mailto:info@polytechnic.am" className="help-contact-item">
                                <img
                                  src="/assets/icons/envelope.svg"
                                  alt="Email"
                                  width="24"
                                  height="24"
                                />
                                <div>
                                  <strong>Email Support</strong>
                                  <p>info@polytechnic.am</p>
                                </div>
                              </a>
                              <a href="tel:010580102" className="help-contact-item">
                                <img
                                  src="/assets/icons/phone-call.svg"
                                  alt="Phone"
                                  width="24"
                                  height="24"
                                />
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
                  </main>
                </div>
              )}
            </main>
          </div>

          {/* Graduation Modal */}
          {showGraduationModal && selectedUser && (
            <div
              className="modal-overlay"
              onClick={() => {
                setShowGraduationModal(false)
                setSelectedUser(null)
                setGraduationDate('')
              }}
            >
              <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                  <h3>Set Graduation Date</h3>
                  <button
                    className="modal-close"
                    onClick={() => {
                      setShowGraduationModal(false)
                      setSelectedUser(null)
                      setGraduationDate('')
                    }}
                  >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z"
                        fill="currentColor"
                      />
                    </svg>
                  </button>
                </div>
                <div className="modal-body">
                  <p>
                    Set graduation date for{' '}
                    <strong>
                      {selectedUser.name} {selectedUser.surname}
                    </strong>
                  </p>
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
                  <p className="form-note">
                    This will archive the student account after graduation.
                  </p>
                </div>
                <div className="modal-actions">
                  <button
                    className="action-btn cancel-btn"
                    onClick={() => {
                      setShowGraduationModal(false)
                      setSelectedUser(null)
                      setGraduationDate('')
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    className="action-btn save-btn"
                    onClick={handleSetGraduationDate}
                    disabled={!graduationDate}
                  >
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
                      <path
                        d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z"
                        fill="currentColor"
                      />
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
                    {selectedReport.description && (
                      <div className="detail-row">
                        <strong>Details:</strong> <span>{selectedReport.description}</span>
                      </div>
                    )}
                    <div className="detail-row">
                      <strong>Date:</strong> <span>{selectedReport.date}</span>
                    </div>
                    <div className="detail-row">
                      <strong>Status:</strong>{' '}
                      <span className={`report-status ${selectedReport.status}`}>
                        {selectedReport.status}
                      </span>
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
                      <button
                        className="action-btn remove-btn"
                        onClick={async () => {
                          if (
                            !(await askConfirm('Are you sure you want to remove this content?', {
                              label: 'Remove',
                            }))
                          )
                            return
                          handleRemoveContent(selectedReport.id)
                          setSelectedReport(null)
                        }}
                      >
                        Remove Content
                      </button>
                      <button
                        className="action-btn dismiss-btn"
                        onClick={() => {
                          handleDismissReport(selectedReport.id)
                          setSelectedReport(null)
                        }}
                      >
                        Dismiss Report
                      </button>
                    </>
                  )}
                  <button className="action-btn cancel-btn" onClick={() => setSelectedReport(null)}>
                    Close
                  </button>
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
        {reportPostId !== null && (
          <ReportContentDialog postId={reportPostId} onClose={() => setReportPostId(null)} />
        )}
        <header className="dashboard-header">
          <div className="dashboard-header-content">
            <div className="dashboard-logo-container">
              <button
                className="logo-button"
                onClick={() => setActiveNav('home')}
                aria-label="Go to home"
              >
                <img
                  src="/assets/images/Polytech_Logo.png"
                  alt="NPUA Logo"
                  className="logo-image"
                />
              </button>
            </div>
            <div className="search-container" ref={mainSearchRef}>
              <form
                className="search-input-wrapper"
                role="search"
                onSubmit={async (event) => {
                  event.preventDefault()
                  const query = mainSearchQuery.trim()
                  if (!query) return
                  setMainSearchSubmitted(true)
                  setMainSearchOpen(true)
                  setMainSearchLoading(true)
                  try {
                    setMainSearchResults(await searchPublicPeople(query))
                    setMainSearchError('')
                  } catch (error) {
                    setMainSearchError(error.message)
                  } finally {
                    setMainSearchLoading(false)
                  }
                }}
              >
                <img src="/assets/icons/search.svg" alt="" className="search-icon" />
                <input
                  type="search"
                  placeholder="Search people"
                  className="search-input"
                  aria-label="Search people"
                  value={mainSearchQuery}
                  onChange={(event) => {
                    setMainSearchQuery(event.target.value)
                    setMainSearchSubmitted(false)
                    setMainSearchOpen(Boolean(event.target.value.trim()))
                    setMainSearchResults([])
                    setMainSearchLoading(Boolean(event.target.value.trim()))
                    setMainSearchError('')
                  }}
                  onFocus={() => setMainSearchOpen(Boolean(mainSearchQuery.trim()))}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') setMainSearchOpen(false)
                  }}
                />
                {mainSearchQuery.trim() && (
                  <button className="main-search-submit" type="submit">
                    Search
                  </button>
                )}
              </form>
              {mainSearchOpen && (
                <div className="main-search-results" role="listbox" aria-label="People results">
                  {mainSearchSubmitted && (
                    <div className="main-search-heading">
                      Results for “{mainSearchQuery.trim()}”
                    </div>
                  )}
                  {mainSearchLoading && <p className="main-search-status">Searching...</p>}
                  {mainSearchError && <p className="main-search-status">{mainSearchError}</p>}
                  {!mainSearchLoading && !mainSearchError && !mainSearchResults.length && (
                    <p className="main-search-status">No people found.</p>
                  )}
                  {(mainSearchSubmitted ? mainSearchResults : mainSearchResults.slice(0, 5)).map(
                    (person) => (
                      <button
                        key={person.id}
                        type="button"
                        className="main-search-result"
                        role="option"
                        aria-selected="false"
                        onClick={() => openPublicProfile(person)}
                      >
                        <img src={person.avatar} alt="" />
                        <span>
                          <strong>
                            {person.name} {person.surname}
                          </strong>
                          <small>
                            {person.role}
                            {person.groupName || person.department
                              ? ` · ${person.groupName || person.department}`
                              : ''}
                          </small>
                        </span>
                      </button>
                    ),
                  )}
                </div>
              )}
            </div>
            <nav className="nav-icons" aria-label="Main navigation">
              {NAV_ITEMS.map((nav) => (
                <button
                  key={nav}
                  className={`nav-icon ${activeNav === nav ? 'active' : ''}`}
                  onClick={() => {
                    if (nav === 'notifications') setUnreadNotificationCount(0)
                    setActiveNav(nav)
                  }}
                  aria-label={nav}
                  aria-current={activeNav === nav ? 'page' : undefined}
                >
                  <img
                    src={`/assets/icons/${getNavIconPath(nav)}.svg`}
                    alt={nav}
                    width="28"
                    height="28"
                  />
                  {nav === 'notifications' && actualUnreadCount > 0 && (
                    <span
                      className="notification-badge"
                      aria-label={`${actualUnreadCount} unread notifications`}
                    >
                      {actualUnreadCount}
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
                  <path
                    d="M12 12C14.21 12 16 10.21 16 8C16 5.79 14.21 4 12 4C9.79 4 8 5.79 8 8C8 10.21 9.79 12 12 12ZM12 14C9.33 14 4 15.34 4 18V20H20V18C20 15.34 14.67 14 12 14Z"
                    fill="white"
                  />
                </svg>
              </button>
              <button
                className="nav-icon logout-btn"
                onClick={() => {
                  handleLogout()
                }}
                aria-label="Logout"
                title="Logout"
              >
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M17 7L15.59 8.41L18.17 11H8V13H18.17L15.59 15.59L17 17L22 12L17 7ZM4 5H12V3H4C2.9 3 2 3.9 2 5V19C2 20.1 2.9 21 4 21H12V19H4V5Z"
                    fill="white"
                  />
                </svg>
              </button>
            </nav>
          </div>
        </header>
        {activeNav === 'notifications' ? (
          <div className="notifications-container">
            <main className="notifications-main">
              <div className="notifications-filters" role="tablist">
                {NOTIFICATION_FILTERS.map((filter) => (
                  <button
                    key={filter}
                    className={`notification-filter-btn ${
                      notificationFilter === filter ? 'active' : ''
                    }`}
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
                  const displayNotifications = [
                    ...serverNotifications
                      .filter(
                        (item) =>
                          item.type !== 'announcement' || notificationSettings.announcements,
                      )
                      .map((item) => ({
                        id: `server-${item.id}`,
                        serverId: item.id,
                        postId: item.postId,
                        chatId: item.chatId,
                        type: item.type.startsWith('course_')
                          ? 'subject'
                          : item.type.startsWith('chat_')
                            ? item.type
                            : item.type.startsWith('resource_')
                              ? 'join-request'
                              : item.type === 'announcement' || item.type === 'mention'
                                ? item.type
                                : 'friend',
                        icon:
                          item.type === 'resource_request'
                            ? 'hourglass'
                            : item.type === 'announcement' || item.type === 'mention'
                              ? 'bell'
                              : 'followers',
                        text: item.text,
                        time: new Date(item.createdAt).toLocaleDateString(),
                        dotColor: item.isRead ? null : 'blue',
                        background: item.isRead ? 'white' : 'light-blue',
                      })),
                  ]

                  const filteredNotifications = displayNotifications.filter((notif) => {
                    if (notificationFilter === 'All') return true
                    if (notif.type === 'announcement') return notificationFilter === 'Resources'
                    if (notificationFilter === 'Resources') {
                      if (userType === 'professor') {
                        return notif.type === 'join-request'
                      }
                      return notif.type === 'subject' || notif.type === 'join-request'
                    }
                    if (notificationFilter === 'Friends')
                      return notif.type === 'friend' || notif.type === 'mention'
                    return true
                  })
                  return filteredNotifications.length ? (
                    filteredNotifications.map((notification) => (
                      <div
                        key={notification.id}
                        className={`notification-item ${notification.background}`}
                        role="listitem"
                        style={{ cursor: 'pointer' }}
                        tabIndex={0}
                        onClick={() =>
                          followNotification(notification.serverId).catch((error) =>
                            notify(error.message),
                          )
                        }
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            followNotification(notification.serverId).catch((error) =>
                              notify(error.message),
                            )
                          }
                        }}
                      >
                        <div className="notification-icon">
                          {notification.type === 'join-request' ? (
                            <img
                              src="/assets/images/hourglass.png"
                              alt="Join request"
                              width="24"
                              height="24"
                            />
                          ) : (
                            <img
                              src={`/assets/icons/${notification.icon}.svg`}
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
                            <span
                              className={`notification-dot ${notification.dotColor}`}
                              aria-label="New"
                            ></span>
                          )}
                          <span className="notification-time">{notification.time}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="notifications-empty">No notifications yet.</p>
                  )
                })()}
              </div>
            </main>
          </div>
        ) : activeNav === 'settings' ? (
          <div className="settings-container">
            <aside className="settings-sidebar">
              <h2 className="settings-title">Settings</h2>
              <nav className="settings-nav" role="navigation" aria-label="Settings navigation">
                {SETTINGS_CATEGORIES.map((category) => (
                  <button
                    key={category.id}
                    className={`settings-nav-item ${
                      selectedSetting === category.id ? 'active' : ''
                    }`}
                    onClick={() => {
                      setSelectedSetting(category.id)
                      setSecuritySubPage(null)
                    }}
                    aria-current={selectedSetting === category.id ? 'page' : undefined}
                  >
                    <img
                      src={`/assets/icons/${category.icon}.svg`}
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
                  <p className="settings-section-description">
                    Update your personal information and profile details.
                  </p>
                  <div className="settings-profile-section">
                    <div className="settings-profile-avatar">
                      <img src={profilePhoto} alt="Profile" className="settings-avatar-img" />
                      <input
                        type="file"
                        ref={fileInputRef}
                        accept="image/jpeg,image/png,image/gif,image/webp"
                        onChange={handleProfilePhotoChange}
                        style={{ display: 'none' }}
                        aria-label="Upload profile picture"
                      />
                      <button
                        className="settings-avatar-change"
                        aria-label="Change profile picture"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={profilePhotoBusy}
                      >
                        <img
                          src="/assets/icons/camera.svg"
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
                        <label htmlFor="settings-name" className="settings-label">
                          Name
                        </label>
                        <input
                          type="text"
                          id="settings-name"
                          className="settings-input"
                          value={accountData.name}
                          onChange={(e) =>
                            setAccountData((prev) => ({ ...prev, name: e.target.value }))
                          }
                          placeholder="Enter your first name"
                        />
                      </div>
                      <div className="settings-field">
                        <label htmlFor="settings-surname" className="settings-label">
                          Surname
                        </label>
                        <input
                          type="text"
                          id="settings-surname"
                          className="settings-input"
                          value={accountData.surname}
                          onChange={(e) =>
                            setAccountData((prev) => ({ ...prev, surname: e.target.value }))
                          }
                          placeholder="Enter your last name"
                        />
                      </div>
                      <div className="settings-field">
                        <label htmlFor="settings-email" className="settings-label">
                          Email
                        </label>
                        <input
                          type="email"
                          id="settings-email"
                          className="settings-input"
                          value={accountData.email}
                          readOnly
                          placeholder="your.email@polytechnic.am"
                        />
                      </div>
                      <div className="settings-field">
                        <label className="subjects-label" htmlFor="settings-group-number-select">
                          {userType === 'professor' ? 'Department:' : 'Group Number:'}
                        </label>
                        <input
                          type="text"
                          id="settings-group-number-select"
                          className="settings-input"
                          value={accountData.groupId || 'Not assigned yet'}
                          readOnly
                        />
                      </div>
                      <div className="settings-field">
                        <label htmlFor="settings-info" className="settings-label">
                          Info
                        </label>
                        <input
                          type="text"
                          id="settings-info"
                          className="settings-input"
                          value={accountData.info || ''}
                          onChange={(e) => {
                            const value = e.target.value.slice(0, 50)
                            setAccountData((prev) => ({ ...prev, info: value }))
                          }}
                          maxLength={50}
                          placeholder="Enter additional information (e.g., Bachelor: Computer Science)"
                        />
                        <span className="settings-char-count">
                          {accountData.info?.length || 0}/50
                        </span>
                      </div>
                      <div className="settings-actions">
                        <button
                          className="settings-save-btn"
                          onClick={() =>
                            saveOwnProfile(accountData)
                              .then(() => notify('Account information saved successfully!'))
                              .catch((error) => notify(error.message))
                          }
                        >
                          Save Changes
                        </button>
                        <button
                          className="settings-cancel-btn"
                          onClick={() => {
                            if (savedProfile)
                              setAccountData({
                                name: savedProfile.firstName || '',
                                surname: savedProfile.lastName || '',
                                email: savedProfile.email,
                                groupId:
                                  userType === 'professor'
                                    ? savedProfile.department || ''
                                    : savedProfile.groupName || '',
                                info: savedProfile.bio || '',
                              })
                            setProfilePhoto(serverProfilePhoto)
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
                  <p className="settings-section-description">
                    Manage how and when you receive notifications.
                  </p>

                  {/* General Settings */}
                  <div className="notification-section-group">
                    <h4 className="notification-group-title">Settings</h4>
                    <div className="settings-notifications-list">
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Push Notifications</h4>
                          <p className="notification-item-desc">
                            Receive browser push notifications
                          </p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={pushOnDevice && notificationSettings.pushNotifications}
                            onChange={async (event) => {
                              const enabled = event.target.checked
                              try {
                                if (enabled) await enableBrowserPush()
                                else await disableBrowserPush()
                                setPushOnDevice(enabled)
                                setNotificationSettings((current) => ({
                                  ...current,
                                  pushNotifications: enabled,
                                }))
                              } catch (error) {
                                notify(error.message)
                              }
                            }}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Quiet Hours</h4>
                          <p className="notification-item-desc">
                            Mute notifications during specified hours
                          </p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.quietHours}
                            onChange={(e) =>
                              setNotificationSettings((prev) => ({
                                ...prev,
                                quietHours: e.target.checked,
                              }))
                            }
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
                              onChange={(e) =>
                                setNotificationSettings((prev) => ({
                                  ...prev,
                                  quietHoursStart: e.target.value,
                                }))
                              }
                            />
                          </div>
                          <div className="settings-field">
                            <label className="settings-label">To</label>
                            <input
                              type="time"
                              className="settings-input"
                              value={notificationSettings.quietHoursEnd}
                              onChange={(e) =>
                                setNotificationSettings((prev) => ({
                                  ...prev,
                                  quietHoursEnd: e.target.value,
                                }))
                              }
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
                          <h4 className="notification-item-title">Connection requests</h4>
                          <p className="notification-item-desc">
                            When someone sends you a connection request
                          </p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.connectionRequests}
                            onChange={(e) =>
                              setNotificationSettings((prev) => ({
                                ...prev,
                                connectionRequests: e.target.checked,
                              }))
                            }
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Request accepted</h4>
                          <p className="notification-item-desc">
                            When someone accepts your connection request
                          </p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.requestAccepted}
                            onChange={(e) =>
                              setNotificationSettings((prev) => ({
                                ...prev,
                                requestAccepted: e.target.checked,
                              }))
                            }
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Mentions and tags</h4>
                          <p className="notification-item-desc">
                            When someone mentions or tags you
                          </p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.mentionsOrTags}
                            onChange={(e) =>
                              setNotificationSettings((prev) => ({
                                ...prev,
                                mentionsOrTags: e.target.checked,
                              }))
                            }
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
                          <p className="notification-item-desc">
                            When someone comments on your posts
                          </p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.commentsOnPost}
                            onChange={(e) =>
                              setNotificationSettings((prev) => ({
                                ...prev,
                                commentsOnPost: e.target.checked,
                              }))
                            }
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Replies to my comments</h4>
                          <p className="notification-item-desc">
                            When someone replies to your comments
                          </p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.repliesToComment}
                            onChange={(e) =>
                              setNotificationSettings((prev) => ({
                                ...prev,
                                repliesToComment: e.target.checked,
                              }))
                            }
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Tagged in posts or comments</h4>
                          <p className="notification-item-desc">
                            When you're tagged in a post or comment
                          </p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.taggedInPostOrComment}
                            onChange={(e) =>
                              setNotificationSettings((prev) => ({
                                ...prev,
                                taggedInPostOrComment: e.target.checked,
                              }))
                            }
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Reactions to my posts</h4>
                          <p className="notification-item-desc">
                            When someone reacts to your posts or comments
                          </p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.reactionsToPostOrComment}
                            onChange={(e) =>
                              setNotificationSettings((prev) => ({
                                ...prev,
                                reactionsToPostOrComment: e.target.checked,
                              }))
                            }
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Announcements</h4>
                          <p className="notification-item-desc">
                            When someone posts an announcement
                          </p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.announcements}
                            onChange={(e) =>
                              setNotificationSettings((prev) => ({
                                ...prev,
                                announcements: e.target.checked,
                              }))
                            }
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Student-only course updates */}
                  {userType !== 'professor' && (
                    <div className="notification-section-group">
                      <h4 className="notification-group-title">Course updates</h4>
                      <div className="settings-notifications-list">
                        <div className="settings-notification-item">
                          <div className="notification-item-info">
                            <h4 className="notification-item-title">New course materials</h4>
                            <p className="notification-item-desc">
                              When materials or resources are added
                            </p>
                          </div>
                          <label className="settings-toggle">
                            <input
                              type="checkbox"
                              checked={notificationSettings.courseMaterialsAdded}
                              onChange={(e) =>
                                setNotificationSettings((prev) => ({
                                  ...prev,
                                  courseMaterialsAdded: e.target.checked,
                                }))
                              }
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
                              onChange={(e) =>
                                setNotificationSettings((prev) => ({
                                  ...prev,
                                  lecturerUpdates: e.target.checked,
                                }))
                              }
                            />
                            <span className="toggle-slider"></span>
                          </label>
                        </div>
                      </div>
                    </div>
                  )}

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
                            onChange={(e) =>
                              setNotificationSettings((prev) => ({
                                ...prev,
                                newMessages: e.target.checked,
                              }))
                            }
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Added to group chat</h4>
                          <p className="notification-item-desc">
                            When you're added to a new group chat
                          </p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.addedToGroupChat}
                            onChange={(e) =>
                              setNotificationSettings((prev) => ({
                                ...prev,
                                addedToGroupChat: e.target.checked,
                              }))
                            }
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Message reactions</h4>
                          <p className="notification-item-desc">
                            When someone reacts to your messages
                          </p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={notificationSettings.reactionsToMessage}
                            onChange={(e) =>
                              setNotificationSettings((prev) => ({
                                ...prev,
                                reactionsToMessage: e.target.checked,
                              }))
                            }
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
                            onChange={(e) =>
                              setNotificationSettings((prev) => ({
                                ...prev,
                                removedFromChat: e.target.checked,
                              }))
                            }
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {selectedSetting === 'privacy' && (
                <div className="settings-section">
                  <h3 className="settings-section-title">Privacy Settings</h3>
                  <p className="settings-section-description">
                    Control who can see your information and interact with you.
                  </p>

                  <div className="notification-section-group">
                    <h4 className="notification-group-title">Activity Status</h4>
                    <div className="settings-notifications-list">
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Show Online Status</h4>
                          <p className="notification-item-desc">
                            Let others see when you're online
                          </p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={privacySettings.showOnlineStatus}
                            onChange={(e) =>
                              setPrivacySettings((prev) => ({
                                ...prev,
                                showOnlineStatus: e.target.checked,
                              }))
                            }
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                      <div className="settings-notification-item">
                        <div className="notification-item-info">
                          <h4 className="notification-item-title">Read Receipts</h4>
                          <p className="notification-item-desc">
                            Let others know when you've read their messages
                          </p>
                        </div>
                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={privacySettings.showReadReceipts}
                            onChange={(e) =>
                              setPrivacySettings((prev) => ({
                                ...prev,
                                showReadReceipts: e.target.checked,
                              }))
                            }
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {selectedSetting === 'security' && !securitySubPage && (
                <div className="settings-section">
                  <h3 className="settings-section-title">Security</h3>
                  <p className="settings-section-description">
                    Manage your account security and data.
                  </p>
                  <div className="settings-options-list">
                    <button
                      className="settings-option-item"
                      onClick={() => setSecuritySubPage('password')}
                    >
                      <span>Change Password</span>
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z"
                          fill="#666"
                        />
                      </svg>
                    </button>
                    <button
                      className="settings-option-item"
                      onClick={() => setSecuritySubPage('blocked')}
                    >
                      <span>Blocked Users</span>
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z"
                          fill="#666"
                        />
                      </svg>
                    </button>
                    <button
                      className="settings-option-item"
                      onClick={() => setSecuritySubPage('sessions')}
                    >
                      <span>Active Sessions</span>
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z"
                          fill="#666"
                        />
                      </svg>
                    </button>
                    <button
                      className="settings-option-item settings-danger-option"
                      onClick={() => {
                        setDeleteAccountPassword('')
                        setDeleteAccountError('')
                        setCurrentPage(PAGES.DELETE_ACCOUNT_CONFIRM)
                      }}
                    >
                      <span>Delete Account</span>
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z"
                          fill="#d32f2f"
                        />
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
                  <button className="settings-back-btn" onClick={() => setSecuritySubPage(null)}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M15.41 7.41L14 6L8 12L14 18L15.41 16.59L10.83 12L15.41 7.41Z"
                        fill="#666"
                      />
                    </svg>
                    Back
                  </button>
                  <h3 className="settings-section-title">Change Password</h3>
                  <p className="settings-section-description">
                    Update your password to keep your account secure.
                  </p>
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
                      hint={PASSWORD_POLICY_HINT}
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
                        onClick={async () => {
                          if (!settingsCurrentPassword) {
                            setSettingsPasswordError('Current password is required')
                            return
                          }
                          if (settingsNewPassword !== settingsConfirmPassword) {
                            setSettingsPasswordError('New passwords do not match')
                            return
                          }
                          const passwordError = validateNewPassword(settingsNewPassword)
                          if (passwordError) {
                            setSettingsPasswordError(passwordError)
                            return
                          }
                          try {
                            await changeOwnPassword(settingsCurrentPassword, settingsNewPassword)
                          } catch (error) {
                            setSettingsPasswordError(error.message)
                            return
                          }
                          notify('Password changed successfully!')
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
                  <button className="settings-back-btn" onClick={() => setSecuritySubPage(null)}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M15.41 7.41L14 6L8 12L14 18L15.41 16.59L10.83 12L15.41 7.41Z"
                        fill="#666"
                      />
                    </svg>
                    Back
                  </button>
                  <h3 className="settings-section-title">Blocked Users</h3>
                  <p className="settings-section-description">
                    Users you have blocked will not be able to contact you or see your posts.
                  </p>
                  {blockedUsers.length === 0 ? (
                    <div className="settings-empty-state">
                      <p>You haven't blocked any users yet.</p>
                    </div>
                  ) : (
                    <div className="blocked-users-list">
                      {blockedUsers.map((user) => (
                        <div key={user.id} className="blocked-user-item">
                          <div className="blocked-user-info">
                            <div className="blocked-user-avatar">
                              <img src={user.avatar || '/assets/images/student.png'} alt="" />
                            </div>
                            <div className="blocked-user-details">
                              <h4 className="blocked-user-name">{user.name}</h4>
                              <p className="blocked-user-email">{user.email}</p>
                              <p className="blocked-user-date">
                                Blocked on {new Date(user.blockedDate).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          <button
                            className="blocked-user-unblock-btn"
                            onClick={async () => {
                              if (await askConfirm(`Unblock ${user.name}?`, { label: 'Unblock' })) {
                                try {
                                  const response = await fetch(`/api/me/blocked-users/${user.id}`, {
                                    method: 'DELETE',
                                    credentials: 'same-origin',
                                  })
                                  const data = await readAccountResponse(response)
                                  if (!response.ok)
                                    throw new Error(data.error || 'Could not unblock user.')
                                  setBlockedUsers((current) =>
                                    current.filter((item) => item.id !== user.id),
                                  )
                                } catch (error) {
                                  notify(error.message)
                                }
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
                  <button className="settings-back-btn" onClick={() => setSecuritySubPage(null)}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M15.41 7.41L14 6L8 12L14 18L15.41 16.59L10.83 12L15.41 7.41Z"
                        fill="#666"
                      />
                    </svg>
                    Back
                  </button>
                  <h3 className="settings-section-title">Active Sessions</h3>
                  <p className="settings-section-description">
                    Manage devices where you're currently signed in. Sign out from any device you
                    don't recognize.
                  </p>
                  <div className="active-sessions-list">
                    {activeSessions.map((session) => (
                      <div key={session.id} className="active-session-item">
                        <div className="session-info">
                          <div className="session-device-icon">
                            {session.device.includes('Chrome') ? (
                              <img
                                src="/assets/icons/chrome.svg"
                                alt="Chrome"
                                width="24"
                                height="24"
                              />
                            ) : session.device.includes('Safari') ? (
                              <img
                                src="/assets/images/safari-icon.png"
                                alt="Safari"
                                width="24"
                                height="24"
                              />
                            ) : (
                              <img
                                src="/assets/icons/firefox.svg"
                                alt="Firefox"
                                width="24"
                                height="24"
                              />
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
                            onClick={async () => {
                              if (
                                await askConfirm(`Sign out from ${session.device}?`, {
                                  label: 'Sign out',
                                })
                              ) {
                                try {
                                  await revokeSession(session.id)
                                } catch (error) {
                                  notify(error.message)
                                }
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
                      onClick={async () => {
                        if (
                          await askConfirm('Sign out from all other devices?', {
                            label: 'Sign out',
                          })
                        ) {
                          try {
                            await revokeOtherSessions()
                          } catch (error) {
                            notify(error.message)
                          }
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
                  <p className="settings-section-description">
                    Customize your experience on NPUAverse.am
                  </p>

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
                          onChange={(e) =>
                            setPreferences((prev) => ({ ...prev, language: e.target.value }))
                          }
                        >
                          <option value="en">English</option>
                          <option value="hy">Հայերեն (Armenian)</option>
                          <option value="ru">Русский (Russian)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {selectedSetting === 'help' && (
                <div className="settings-section">
                  <h3 className="settings-section-title">Help & Support</h3>
                  <p className="settings-section-description">
                    Find answers to common questions and get support.
                  </p>
                  <div className="help-content">
                    <div className="help-section">
                      <h4 className="help-section-title">Frequently Asked Questions</h4>
                      <div className="help-faq-list">
                        <div className="help-faq-item">
                          <h5 className="help-faq-question">How do I reset my password?</h5>
                          <p className="help-faq-answer">
                            Click on "Forgot password?" on the sign-in page, enter your email
                            address, and follow the instructions sent to your email.
                          </p>
                        </div>
                        <div className="help-faq-item">
                          <h5 className="help-faq-question">How do I change my profile picture?</h5>
                          <p className="help-faq-answer">
                            Go to Settings → Account, click on the camera icon on your profile
                            picture, and upload a new image.
                          </p>
                        </div>
                        <div className="help-faq-item">
                          <h5 className="help-faq-question">How do I block a user?</h5>
                          <p className="help-faq-answer">
                            Go to the user's profile, click on the menu (three dots), and select
                            "Block User". You can manage blocked users in Settings → Security →
                            Blocked Users.
                          </p>
                        </div>
                        <div className="help-faq-item">
                          <h5 className="help-faq-question">
                            How do I report inappropriate content?
                          </h5>
                          <p className="help-faq-answer">
                            Click on the menu (three dots) on any post or message, select "Report",
                            and provide details about the issue.
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="help-section">
                      <h4 className="help-section-title">Contact Support</h4>
                      <div className="help-contact-options">
                        <a href="mailto:info@polytechnic.am" className="help-contact-item">
                          <img
                            src="/assets/icons/envelope.svg"
                            alt="Email"
                            width="24"
                            height="24"
                          />
                          <div>
                            <strong>Email Support</strong>
                            <p>info@polytechnic.am</p>
                          </div>
                        </a>
                        <a href="tel:010580102" className="help-contact-item">
                          <img
                            src="/assets/icons/phone-call.svg"
                            alt="Phone"
                            width="24"
                            height="24"
                          />
                          <div>
                            <strong>Phone Support</strong>
                            <p>010580102</p>
                          </div>
                        </a>
                        <a
                          href="https://polytech.am"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="help-contact-item"
                        >
                          <img src="/assets/icons/globe.svg" alt="Website" width="24" height="24" />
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
                        <a href="#" className="help-link">
                          User Guide
                        </a>
                        <a href="#" className="help-link">
                          Privacy Policy
                        </a>
                        <a href="#" className="help-link">
                          Terms of Service
                        </a>
                        <a href="#" className="help-link">
                          Community Guidelines
                        </a>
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
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM13 17H11V15H13V17ZM13 13H11V7H13V13Z"
                          fill="white"
                        />
                      </svg>
                      Manage Codes
                    </button>
                    <button
                      className="library-upload-btn"
                      onClick={() => openManageViewers()}
                      aria-label={`${viewerT('manageViewers')} (${viewerCount})`}
                      style={{ background: '#FF9800' }}
                    >
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M16 11C17.66 11 18.99 9.66 18.99 8C18.99 6.34 17.66 5 16 5C14.34 5 13 6.34 13 8C13 9.66 14.34 11 16 11ZM8 11C9.66 11 10.99 9.66 10.99 8C10.99 6.34 9.66 5 8 5C6.34 5 5 6.34 5 8C5 9.66 6.34 11 8 11ZM8 13C5.67 13 1 14.17 1 16.5V19H15V16.5C15 14.17 10.33 13 8 13ZM16 13C15.71 13 15.38 13.02 15.03 13.05C16.19 13.89 17 15.16 17 16.5V19H23V16.5C23 14.17 18.33 13 16 13Z"
                          fill="white"
                        />
                      </svg>
                      {viewerT('manageViewers')} ({viewerCount})
                    </button>
                    <button className="library-upload-btn" onClick={() => setShowUploadForm(true)}>
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path d="M19 13H13V19H11V13H5V11H11V5H13V11H19V13Z" fill="white" />
                      </svg>
                      Add Resource
                    </button>
                  </div>
                )}
              </div>

              <div className="library-filters">
                {userType === 'student' && (
                  <ResourcePicker
                    id="group-filter"
                    label="Group"
                    labelClassName="library-filter-label"
                    className="library-filter-group"
                    kind="group"
                    value={selectedGroup}
                    options={[...new Set(studentAssignments.map((item) => item.group))]}
                    emptyLabel="All Groups"
                    onChange={setSelectedGroup}
                  />
                )}
                <ResourcePicker
                  id="subject-filter"
                  label="Subject"
                  labelClassName="library-filter-label"
                  className="library-filter-group"
                  kind="subject"
                  value={selectedSubject}
                  options={
                    userType === 'professor'
                      ? [...new Set(ownedAssignments.map((item) => item.subject))]
                      : [...new Set(studentAssignments.map((item) => item.subject))]
                  }
                  emptyLabel="All Subjects"
                  onChange={setSelectedSubject}
                />
              </div>

              {/* Separator between filters and content */}
              <div
                style={{
                  height: '1px',
                  background: '#e0e0e0',
                  margin: '0.75rem 0',
                  width: '100%',
                }}
              ></div>

              {showUploadForm && userType === 'professor' && (
                <div className="library-upload-form">
                  <div className="library-upload-header">
                    <h3 className="library-upload-title">
                      {editResourceId ? 'Edit Resource' : 'Add New Resource'}
                    </h3>
                    <button
                      className="library-upload-close"
                      onClick={closeUploadForm}
                      aria-label="Close upload form"
                    >
                      <svg
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z"
                          fill="#666"
                        />
                      </svg>
                    </button>
                  </div>
                  <div className="library-upload-body">
                    <ResourcePicker
                      id="resource-subject"
                      label="Subject *"
                      labelClassName="library-form-label"
                      className="library-form-field"
                      kind="subject"
                      value={uploadFormData.subject}
                      options={[...new Set(ownedAssignments.map((item) => item.subject))]}
                      emptyLabel="Select Subject"
                      onChange={(subject) =>
                        setUploadFormData((prev) => ({ ...prev, subject, groups: [] }))
                      }
                    />
                    <div className="library-form-field">
                      <label htmlFor="resource-title" className="library-form-label">
                        Title *
                      </label>
                      <input
                        type="text"
                        id="resource-title"
                        className="library-form-input"
                        value={uploadFormData.title}
                        onChange={(event) =>
                          setUploadFormData((prev) => ({ ...prev, title: event.target.value }))
                        }
                        placeholder="Enter resource title"
                      />
                    </div>
                    <div className="library-form-field">
                      <span className="library-form-label">{resourceUploadT('bookUrls')}</span>
                      {uploadFormData.urls.map((url, index) => (
                        <div className="library-url-entry" key={index}>
                          <div className="library-repeat-row">
                            <input
                              type="url"
                              className="library-form-input"
                              aria-label={`${resourceUploadT('bookUrls')} ${index + 1}`}
                              aria-invalid={Boolean(url.trim() && !isHttpUrl(url.trim()))}
                              value={url}
                              placeholder="https://..."
                              onChange={(event) =>
                                setUploadFormData((prev) => ({
                                  ...prev,
                                  urls: prev.urls.map((item, row) =>
                                    row === index ? event.target.value : item,
                                  ),
                                }))
                              }
                            />
                            {index > 0 && (
                              <button
                                type="button"
                                className="library-repeat-icon"
                                aria-label={`${resourceUploadT('remove')} ${index + 1}`}
                                onClick={() =>
                                  setUploadFormData((prev) => ({
                                    ...prev,
                                    urls: prev.urls.filter((_, row) => row !== index),
                                  }))
                                }
                              >
                                <span aria-hidden="true">×</span>
                              </button>
                            )}
                          </div>
                          {url.trim() && !isHttpUrl(url.trim()) && (
                            <span className="library-field-error" role="alert">
                              {resourceUploadT('invalidUrl')}
                            </span>
                          )}
                        </div>
                      ))}
                      <button
                        type="button"
                        className="library-add-row"
                        aria-label={`${resourceUploadT('addMore')} ${resourceUploadT('bookUrls')}`}
                        onClick={() =>
                          setUploadFormData((prev) => ({ ...prev, urls: [...prev.urls, ''] }))
                        }
                      >
                        <span aria-hidden="true">+</span>
                        {resourceUploadT('addMore')}
                      </button>
                    </div>
                    <div className="library-form-field">
                      <span className="library-form-label">{resourceUploadT('presentations')}</span>
                      {uploadFormData.files.map((file, index) => (
                        <div className="library-repeat-row" key={index}>
                          <input
                            className="library-file-input"
                            type="file"
                            multiple
                            ref={(input) => {
                              resourceFileInputRefs.current[index] = input
                            }}
                            onChange={(event) => {
                              const selectedFiles = Array.from(event.target.files || [])
                              if (!selectedFiles.length) return
                              if (selectedFiles.some((item) => item.size > 25 * 1024 * 1024)) {
                                notify(resourceUploadT('invalidFile'))
                                event.target.value = ''
                                return
                              }
                              setUploadFormData((prev) => {
                                const files = [...prev.files]
                                files.splice(index, 1, ...selectedFiles)
                                return { ...prev, files }
                              })
                              event.target.value = ''
                            }}
                          />
                          <button
                            type="button"
                            className="library-repeat-icon"
                            aria-label={`${resourceUploadT('attach')} ${index + 1}`}
                            onClick={() => resourceFileInputRefs.current[index]?.click()}
                          >
                            <img src="/assets/icons/paperclip.svg" alt="" width="19" height="19" />
                          </button>
                          <span className="library-file-name" title={file?.name}>
                            {file?.name || resourceUploadT('noFile')}
                          </span>
                          {(file || index > 0) && (
                            <button
                              type="button"
                              className="library-repeat-icon"
                              aria-label={`${resourceUploadT('removeFile')} ${index + 1}`}
                              onClick={() =>
                                setUploadFormData((prev) => ({
                                  ...prev,
                                  files:
                                    index === 0
                                      ? [null, ...prev.files.slice(1)]
                                      : prev.files.filter((_, row) => row !== index),
                                }))
                              }
                            >
                              <span aria-hidden="true">×</span>
                            </button>
                          )}
                        </div>
                      ))}
                      <button
                        type="button"
                        className="library-add-row"
                        aria-label={`${resourceUploadT('addMore')} ${resourceUploadT('presentations')}`}
                        onClick={() =>
                          setUploadFormData((prev) => ({ ...prev, files: [...prev.files, null] }))
                        }
                      >
                        <span aria-hidden="true">+</span>
                        {resourceUploadT('addMore')}
                      </button>
                    </div>
                    <div className="library-form-field">
                      <label htmlFor="resource-description" className="library-form-label">
                        Description
                      </label>
                      <textarea
                        id="resource-description"
                        className="library-form-textarea"
                        rows="3"
                        value={uploadFormData.description}
                        onChange={(e) =>
                          setUploadFormData((prev) => ({ ...prev, description: e.target.value }))
                        }
                        placeholder="Describe the resource..."
                      />
                    </div>
                    <div className="library-form-field">
                      <label className="library-form-label">Groups *</label>
                      <div className="library-groups-selector">
                        {ownedAssignments
                          .filter((item) => item.subject === uploadFormData.subject)
                          .map((item) => item.groupName)
                          .map((group) => (
                            <label
                              key={group}
                              className={`library-group-checkbox ${
                                uploadFormData.groups.includes(group) ? 'selected' : ''
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={uploadFormData.groups.includes(group)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setUploadFormData((prev) => ({
                                      ...prev,
                                      groups: [...prev.groups, group],
                                    }))
                                  } else {
                                    setUploadFormData((prev) => ({
                                      ...prev,
                                      groups: prev.groups.filter((g) => g !== group),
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
                        onClick={saveResource}
                        disabled={resourceSaveBusy}
                      >
                        {resourceSaveBusy
                          ? 'Saving...'
                          : editResourceId
                            ? 'Save Resource'
                            : 'Add Resource'}
                      </button>
                      <button className="library-upload-cancel" onClick={closeUploadForm}>
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {userType === 'professor' ? (
                // Lecturers see only resources from their own teaching assignments.
                <>
                  {/* Join Requests by Subject Section */}
                  {ownedJoinRequests.filter((r) => r.status === 'pending').length > 0 && (
                    <div style={{ marginBottom: '2rem' }}>
                      <h3 className="library-section-title">Join Requests by Subject</h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {(() => {
                          // Group join requests by subject
                          const requestsBySubject = {}
                          ownedJoinRequests
                            .filter((r) => r.status === 'pending')
                            .forEach((request) => {
                              if (!requestsBySubject[request.subject]) {
                                requestsBySubject[request.subject] = []
                              }
                              requestsBySubject[request.subject].push(request)
                            })

                          return Object.entries(requestsBySubject)
                            .sort((a, b) => a[0].localeCompare(b[0]))
                            .map(([subject, requests]) => (
                              <div
                                key={subject}
                                style={{
                                  padding: '1rem',
                                  background: '#f9f9f9',
                                  borderRadius: '12px',
                                  border: '1px solid #e0e0e0',
                                }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    marginBottom: '0.75rem',
                                  }}
                                >
                                  <h4
                                    style={{
                                      margin: 0,
                                      fontSize: '1.125rem',
                                      fontWeight: '600',
                                      color: '#00357A',
                                    }}
                                  >
                                    {subject}
                                  </h4>
                                  <span
                                    style={{
                                      padding: '0.25rem 0.75rem',
                                      borderRadius: '12px',
                                      fontSize: '0.875rem',
                                      fontWeight: '600',
                                      background: '#ffc107',
                                      color: 'white',
                                    }}
                                  >
                                    {requests.length}{' '}
                                    {requests.length === 1 ? 'request' : 'requests'}
                                  </span>
                                </div>
                                <div
                                  style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.75rem',
                                  }}
                                >
                                  {requests.map((request) => (
                                    <div
                                      key={request.id}
                                      style={{
                                        padding: '0.875rem',
                                        background: 'white',
                                        borderRadius: '8px',
                                        border: '1px solid #e0e0e0',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                      }}
                                    >
                                      <div style={{ flex: 1 }}>
                                        <div style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
                                          {request.studentName}
                                        </div>
                                        <div
                                          style={{
                                            fontSize: '0.875rem',
                                            color: '#666',
                                            marginBottom: '0.25rem',
                                          }}
                                        >
                                          {request.studentEmail}
                                        </div>
                                        <div style={{ fontSize: '0.875rem', color: '#666' }}>
                                          Group: <strong>{request.group}</strong>
                                        </div>
                                      </div>
                                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                                        <button
                                          className="library-upload-submit"
                                          onClick={() => reviewLecturerRequest(request, 'approved')}
                                          disabled={resourceActionBusy}
                                          style={{
                                            padding: '0.5rem 1rem',
                                            fontSize: '0.875rem',
                                            background: '#28a745',
                                          }}
                                        >
                                          Approve
                                        </button>
                                        <button
                                          className="library-upload-cancel"
                                          onClick={() => reviewLecturerRequest(request, 'rejected')}
                                          disabled={resourceActionBusy}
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
                    {lecturerResources
                      .filter((resource) => {
                        if (selectedSubject && resource.subject !== selectedSubject) return false
                        return true
                      })
                      .map((resource) => (
                        <div key={resource.id} className="library-resource-item">
                          <div className="resource-icon">
                            {resource.type === 'youtube' && (
                              <svg
                                width="32"
                                height="32"
                                viewBox="0 0 24 24"
                                fill="none"
                                aria-hidden="true"
                              >
                                <path
                                  d="M10 16.5L16 12L10 7.5V16.5ZM21.56 7.17C21.69 7.64 21.78 8.27 21.84 9.07C21.91 9.87 21.94 10.56 21.94 11.16L22 12C22 14.19 21.84 15.8 21.56 16.83C21.31 17.73 20.73 18.31 19.83 18.56C19.36 18.69 18.5 18.78 17.18 18.84C15.88 18.91 14.69 18.94 13.59 18.94L12 19C7.81 19 5.2 18.84 4.17 18.56C3.27 18.31 2.69 17.73 2.44 16.83C2.31 16.36 2.22 15.73 2.16 14.93C2.09 14.13 2.06 13.44 2.06 12.84L2 12C2 9.81 2.16 8.2 2.44 7.17C2.69 6.27 3.27 5.69 4.17 5.44C4.64 5.31 5.5 5.22 6.82 5.16C8.12 5.09 9.31 5.06 10.41 5.06L12 5C16.19 5 18.8 5.16 19.83 5.44C20.73 5.69 21.31 6.27 21.56 7.17Z"
                                  fill="#FF0000"
                                />
                              </svg>
                            )}
                            {resource.type === 'link' && (
                              <svg
                                width="32"
                                height="32"
                                viewBox="0 0 24 24"
                                fill="none"
                                aria-hidden="true"
                              >
                                <path
                                  d="M3.9 12C3.9 10.29 5.29 8.9 7 8.9H11V7H7C4.24 7 2 9.24 2 12C2 14.76 4.24 17 7 17H11V15.1H7C5.29 15.1 3.9 13.71 3.9 12ZM8 13H16V11H8V13ZM17 7H13V8.9H17C18.71 8.9 20.1 10.29 20.1 12C20.1 13.71 18.71 15.1 17 15.1H13V17H17C19.76 17 22 14.76 22 12C22 9.24 19.76 7 17 7Z"
                                  fill="#2196F3"
                                />
                              </svg>
                            )}
                            {resource.type === 'book' && (
                              <svg
                                width="32"
                                height="32"
                                viewBox="0 0 24 24"
                                fill="none"
                                aria-hidden="true"
                              >
                                <path
                                  d="M18 2H6C4.9 2 4 2.9 4 4V20C4 21.1 4.9 22 6 22H18C19.1 22 20 21.1 20 20V4C20 2.9 19.1 2 18 2ZM18 20H6V4H18V20Z"
                                  fill="#4CAF50"
                                />
                                <path
                                  d="M8 6H16V8H8V6ZM8 10H16V12H8V10ZM8 14H13V16H8V14Z"
                                  fill="#4CAF50"
                                />
                              </svg>
                            )}
                            {resource.type === 'presentation' && (
                              <svg
                                width="32"
                                height="32"
                                viewBox="0 0 24 24"
                                fill="none"
                                aria-hidden="true"
                              >
                                <path d="M2 2V22H22V2H2ZM20 20H4V4H20V20Z" fill="#FF9800" />
                                <path
                                  d="M6 6H18V8H6V6ZM6 10H18V12H6V10ZM6 14H14V16H6V14Z"
                                  fill="#FF9800"
                                />
                              </svg>
                            )}
                            {resource.type === 'mixed' && (
                              <img
                                src="/assets/icons/paperclip.svg"
                                alt=""
                                width="32"
                                height="32"
                              />
                            )}
                          </div>
                          <div className="resource-content">
                            <div className="resource-header">
                              <h3 className="resource-title">{resource.title}</h3>
                              <span className={`resource-type-badge ${resource.type}`}>
                                {resource.type === 'youtube'
                                  ? 'YouTube'
                                  : resource.type === 'link'
                                    ? 'Link'
                                    : resource.type === 'book'
                                      ? 'Book'
                                      : resource.type === 'mixed'
                                        ? 'Resource'
                                        : 'Presentation'}
                              </span>
                            </div>
                            <p className="resource-description">{resource.description}</p>
                            <div className="resource-meta">
                              <span className="resource-subject">{resource.subject}</span>
                              <span className="resource-groups">{resource.groups.join(', ')}</span>
                              <span className="resource-author">By {resource.author}</span>
                              <span className="resource-date">
                                {new Date(resource.date).toLocaleDateString()}
                              </span>
                            </div>
                            {resource.type === 'mixed' ||
                            resource.urls.length + resource.files.length > 1 ? (
                              <div className="resource-attachment-links">
                                {resource.urls.map((url, index) => (
                                  <a
                                    key={`url-${index}`}
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    URL {index + 1}
                                  </a>
                                ))}
                                {resource.files.map((file, index) => (
                                  <a
                                    key={`file-${index}`}
                                    href={file.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    {file.name}
                                  </a>
                                ))}
                              </div>
                            ) : (
                              <a
                                href={resource.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="resource-link-btn"
                              >
                                {resource.type === 'youtube'
                                  ? 'Watch Video'
                                  : resource.type === 'book'
                                    ? 'Download Book'
                                    : resource.type === 'presentation'
                                      ? 'Download Presentation'
                                      : 'Open Link'}
                                <svg
                                  width="16"
                                  height="16"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  aria-hidden="true"
                                >
                                  <path
                                    d="M19 19H5V5H12V3H5C3.89 3 3 3.9 3 5V19C3 20.1 3.89 21 5 21H19C20.1 21 21 20.1 21 19V12H19V19ZM14 3V5H17.59L7.76 14.83L9.17 16.24L19 6.41V10H21V3H14Z"
                                    fill="currentColor"
                                  />
                                </svg>
                              </a>
                            )}
                            <div className="resource-management-actions">
                              <button
                                type="button"
                                className="library-upload-cancel"
                                onClick={() => editResource(resource)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="library-upload-cancel"
                                aria-label={`Delete ${resource.title}`}
                                onClick={() => deleteResource(resource)}
                              >
                                <img src="/assets/icons/trash.svg" alt="" width="17" height="17" />
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                  {lecturerResources.filter((resource) => {
                    if (selectedSubject && resource.subject !== selectedSubject) return false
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
                  {selectedGroupSubject
                    ? // Show resources for selected group-subject if access granted
                      (() => {
                        const hasAccess = grantedAccess.has(selectedGroupSubject.id)

                        if (!hasAccess) {
                          const existingRequest = joinRequests.find(
                            (request) => request.assignmentId === selectedGroupSubject.id,
                          )

                          return (
                            <>
                              <div style={{ marginBottom: '20px' }}>
                                <button
                                  className="library-back-btn"
                                  onClick={() => setSelectedGroupSubject(null)}
                                  style={{
                                    background: '#666',
                                    padding: '8px 16px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    color: 'white',
                                    cursor: 'pointer',
                                  }}
                                >
                                  ← Back to Groups
                                </button>
                                <h3 style={{ marginTop: '16px', fontSize: '20px' }}>
                                  {selectedGroupSubject.group} - {selectedGroupSubject.subject}
                                </h3>
                              </div>
                              <div className="library-empty-state">
                                <p>
                                  You need access to view resources for {selectedGroupSubject.group}{' '}
                                  - {selectedGroupSubject.subject}
                                </p>
                                {existingRequest && (
                                  <div
                                    style={{
                                      padding: '1rem',
                                      background:
                                        existingRequest.status === 'pending'
                                          ? '#fff3cd'
                                          : existingRequest.status === 'approved'
                                            ? '#d4edda'
                                            : '#f8d7da',
                                      borderRadius: '8px',
                                      border: `1px solid ${
                                        existingRequest.status === 'pending'
                                          ? '#ffc107'
                                          : existingRequest.status === 'approved'
                                            ? '#28a745'
                                            : '#dc3545'
                                      }`,
                                      marginBottom: '1rem',
                                      textAlign: 'center',
                                    }}
                                  >
                                    <div
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.5rem',
                                        padding: '0.5rem 1rem',
                                        borderRadius: '12px',
                                        fontSize: '0.875rem',
                                        fontWeight: '600',
                                        background:
                                          existingRequest.status === 'pending'
                                            ? '#ffc107'
                                            : existingRequest.status === 'approved'
                                              ? '#28a745'
                                              : '#dc3545',
                                        color: 'white',
                                        marginBottom: '0.5rem',
                                      }}
                                    >
                                      {existingRequest.status === 'pending' && (
                                        <img
                                          src="/assets/images/hourglass.png"
                                          alt="Pending"
                                          width="16"
                                          height="16"
                                        />
                                      )}
                                      {existingRequest.status === 'approved' && (
                                        <svg
                                          width="16"
                                          height="16"
                                          viewBox="0 0 24 24"
                                          fill="none"
                                          aria-hidden="true"
                                        >
                                          <path
                                            d="M9 16.17L4.83 12L3.41 13.41L9 19L21 7L19.59 5.59L9 16.17Z"
                                            fill="currentColor"
                                          />
                                        </svg>
                                      )}
                                      {existingRequest.status === 'rejected' && (
                                        <svg
                                          width="16"
                                          height="16"
                                          viewBox="0 0 24 24"
                                          fill="none"
                                          aria-hidden="true"
                                        >
                                          <path
                                            d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z"
                                            fill="currentColor"
                                          />
                                        </svg>
                                      )}
                                      <span>
                                        {existingRequest.status === 'pending'
                                          ? 'Pending'
                                          : existingRequest.status === 'approved'
                                            ? 'Approved'
                                            : 'Rejected'}
                                      </span>
                                    </div>
                                    <p
                                      style={{
                                        margin: '0.5rem 0',
                                        color: '#666',
                                        fontSize: '0.9rem',
                                      }}
                                    >
                                      {existingRequest.status === 'pending'
                                        ? 'Your join request is pending. The professor will review it soon.'
                                        : existingRequest.status === 'approved'
                                          ? 'Your request has been approved! You should now have access.'
                                          : 'Your request was rejected. You can try sending a new request.'}
                                    </p>
                                  </div>
                                )}
                                <div
                                  style={{
                                    display: 'flex',
                                    flexDirection: 'row',
                                    gap: '0.75rem',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexWrap: 'wrap',
                                    marginTop: existingRequest ? '0' : '0',
                                  }}
                                >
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
                                      onClick={() => cancelStudentResourceRequest(existingRequest)}
                                      disabled={resourceActionBusy}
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
                                  ) : (
                                    !existingRequest && (
                                      <button
                                        className="library-join-request-btn"
                                        onClick={() => {
                                          setJoinRequestGroupSubject(selectedGroupSubject)
                                          setShowJoinRequestDialog(true)
                                        }}
                                      >
                                        Send Join Request
                                      </button>
                                    )
                                  )}
                                </div>
                              </div>
                            </>
                          )
                        }

                        const filteredResources = resources.filter((resource) =>
                          resource.assignmentIds.includes(selectedGroupSubject.id),
                        )

                        return (
                          <>
                            <div style={{ marginBottom: '20px' }}>
                              <button
                                className="library-back-btn"
                                onClick={() => setSelectedGroupSubject(null)}
                                style={{
                                  background: '#666',
                                  padding: '8px 16px',
                                  borderRadius: '8px',
                                  border: 'none',
                                  color: 'white',
                                  cursor: 'pointer',
                                }}
                              >
                                ← Back to Groups
                              </button>
                              <h3 style={{ marginTop: '16px', fontSize: '20px' }}>
                                {selectedGroupSubject.group} - {selectedGroupSubject.subject}
                              </h3>
                            </div>
                            <div className="library-resources-list">
                              {filteredResources.map((resource) => (
                                <div key={resource.id} className="library-resource-item">
                                  <div className="resource-icon">
                                    {resource.type === 'youtube' && (
                                      <svg
                                        width="32"
                                        height="32"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        aria-hidden="true"
                                      >
                                        <path
                                          d="M10 16.5L16 12L10 7.5V16.5ZM21.56 7.17C21.69 7.64 21.78 8.27 21.84 9.07C21.91 9.87 21.94 10.56 21.94 11.16L22 12C22 14.19 21.84 15.8 21.56 16.83C21.31 17.73 20.73 18.31 19.83 18.56C19.36 18.69 18.5 18.78 17.18 18.84C15.88 18.91 14.69 18.94 13.59 18.94L12 19C7.81 19 5.2 18.84 4.17 18.56C3.27 18.31 2.69 17.73 2.44 16.83C2.31 16.36 2.22 15.73 2.16 14.93C2.09 14.13 2.06 13.44 2.06 12.84L2 12C2 9.81 2.16 8.2 2.44 7.17C2.69 6.27 3.27 5.69 4.17 5.44C4.64 5.31 5.5 5.22 6.82 5.16C8.12 5.09 9.31 5.06 10.41 5.06L12 5C16.19 5 18.8 5.16 19.83 5.44C20.73 5.69 21.31 6.27 21.56 7.17Z"
                                          fill="#FF0000"
                                        />
                                      </svg>
                                    )}
                                    {resource.type === 'link' && (
                                      <svg
                                        width="32"
                                        height="32"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        aria-hidden="true"
                                      >
                                        <path
                                          d="M3.9 12C3.9 10.29 5.29 8.9 7 8.9H11V7H7C4.24 7 2 9.24 2 12C2 14.76 4.24 17 7 17H11V15.1H7C5.29 15.1 3.9 13.71 3.9 12ZM8 13H16V11H8V13ZM17 7H13V8.9H17C18.71 8.9 20.1 10.29 20.1 12C20.1 13.71 18.71 15.1 17 15.1H13V17H17C19.76 17 22 14.76 22 12C22 9.24 19.76 7 17 7Z"
                                          fill="#2196F3"
                                        />
                                      </svg>
                                    )}
                                    {resource.type === 'book' && (
                                      <svg
                                        width="32"
                                        height="32"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        aria-hidden="true"
                                      >
                                        <path
                                          d="M18 2H6C4.9 2 4 2.9 4 4V20C4 21.1 4.9 22 6 22H18C19.1 22 20 21.1 20 20V4C20 2.9 19.1 2 18 2ZM18 20H6V4H18V20Z"
                                          fill="#4CAF50"
                                        />
                                        <path
                                          d="M8 6H16V8H8V6ZM8 10H16V12H8V10ZM8 14H13V16H8V14Z"
                                          fill="#4CAF50"
                                        />
                                      </svg>
                                    )}
                                    {resource.type === 'presentation' && (
                                      <svg
                                        width="32"
                                        height="32"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        aria-hidden="true"
                                      >
                                        <path d="M2 2V22H22V2H2ZM20 20H4V4H20V20Z" fill="#FF9800" />
                                        <path
                                          d="M6 6H18V8H6V6ZM6 10H18V12H6V10ZM6 14H14V16H6V14Z"
                                          fill="#FF9800"
                                        />
                                      </svg>
                                    )}
                                    {resource.type === 'mixed' && (
                                      <img
                                        src="/assets/icons/paperclip.svg"
                                        alt=""
                                        width="32"
                                        height="32"
                                      />
                                    )}
                                  </div>
                                  <div className="resource-content">
                                    <div className="resource-header">
                                      <h3 className="resource-title">{resource.title}</h3>
                                      <span className={`resource-type-badge ${resource.type}`}>
                                        {resource.type === 'youtube'
                                          ? 'YouTube'
                                          : resource.type === 'link'
                                            ? 'Link'
                                            : resource.type === 'book'
                                              ? 'Book'
                                              : resource.type === 'mixed'
                                                ? 'Resource'
                                                : 'Presentation'}
                                      </span>
                                    </div>
                                    <p className="resource-description">{resource.description}</p>
                                    <div className="resource-meta">
                                      <span className="resource-subject">{resource.subject}</span>
                                      <span className="resource-groups">
                                        {resource.groups.join(', ')}
                                      </span>
                                      <span className="resource-author">By {resource.author}</span>
                                      <span className="resource-date">
                                        {new Date(resource.date).toLocaleDateString()}
                                      </span>
                                    </div>
                                    {resource.type === 'mixed' ||
                                    resource.urls.length + resource.files.length > 1 ? (
                                      <div className="resource-attachment-links">
                                        {resource.urls.map((url, index) => (
                                          <a
                                            key={`url-${index}`}
                                            href={url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                          >
                                            URL {index + 1}
                                          </a>
                                        ))}
                                        {resource.files.map((file, index) => (
                                          <a
                                            key={`file-${index}`}
                                            href={file.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                          >
                                            {file.name}
                                          </a>
                                        ))}
                                      </div>
                                    ) : (
                                      <a
                                        href={resource.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="resource-link-btn"
                                      >
                                        {resource.type === 'youtube'
                                          ? 'Watch Video'
                                          : resource.type === 'book'
                                            ? 'Download Book'
                                            : resource.type === 'presentation'
                                              ? 'Download Presentation'
                                              : 'Open Link'}
                                        <svg
                                          width="16"
                                          height="16"
                                          viewBox="0 0 24 24"
                                          fill="none"
                                          aria-hidden="true"
                                        >
                                          <path
                                            d="M19 19H5V5H12V3H5C3.89 3 3 3.9 3 5V19C3 20.1 3.89 21 5 21H19C20.1 21 21 20.1 21 19V12H19V19ZM14 3V5H17.59L7.76 14.83L9.17 16.24L19 6.41V10H21V3H14Z"
                                            fill="currentColor"
                                          />
                                        </svg>
                                      </a>
                                    )}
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
                    : // Show list of group-subject combinations organized by sections
                      (() => {
                        const groupSubjectList = studentAssignments
                          .filter((comb) => {
                            if (selectedSubject && comb.subject !== selectedSubject) return false
                            if (selectedGroup && comb.group !== selectedGroup) return false
                            return true
                          })
                          .sort((a, b) => {
                            if (a.group !== b.group) return a.group.localeCompare(b.group)
                            return a.subject.localeCompare(b.subject)
                          })

                        // Separate into sections
                        const allResources = groupSubjectList
                        const resourcesWithAccess = groupSubjectList.filter((comb) =>
                          grantedAccess.has(comb.id),
                        )
                        const pendingResources = groupSubjectList.filter((comb) => {
                          const pendingRequest = joinRequests.find(
                            (request) =>
                              request.assignmentId === comb.id && request.status === 'pending',
                          )
                          return pendingRequest && !grantedAccess.has(comb.id)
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

                        const renderResourceItem = (comb) => {
                          const hasAccess = grantedAccess.has(comb.id)
                          const pendingRequest = joinRequests.find(
                            (request) =>
                              request.assignmentId === comb.id && request.status === 'pending',
                          )

                          return (
                            <div
                              key={comb.id}
                              className="library-resource-item"
                              style={{ cursor: 'pointer' }}
                              onClick={() => setSelectedGroupSubject(comb)}
                            >
                              <div className="resource-content">
                                <div className="resource-header">
                                  <h3 className="resource-title">
                                    {comb.group} - {comb.subject}
                                  </h3>
                                  {resourceFilter === 'all' && hasAccess && (
                                    <span
                                      className="resource-type-badge"
                                      style={{ background: '#4CAF50' }}
                                    >
                                      Access Granted
                                    </span>
                                  )}
                                  {resourceFilter === 'all' && !hasAccess && pendingRequest && (
                                    <span
                                      className="resource-type-badge"
                                      style={{ background: '#ffc107', color: '#000' }}
                                    >
                                      <img
                                        src="/assets/images/hourglass.png"
                                        alt="Pending"
                                        width="14"
                                        height="14"
                                        style={{ marginRight: '4px', verticalAlign: 'middle' }}
                                      />
                                      Pending
                                    </span>
                                  )}
                                </div>
                                <p className="resource-description">
                                  {comb.lecturer} ·{' '}
                                  {hasAccess
                                    ? 'Click to view resources'
                                    : pendingRequest
                                      ? 'Your request is pending'
                                      : 'Click to request access'}
                                </p>
                              </div>
                              <svg
                                width="24"
                                height="24"
                                viewBox="0 0 24 24"
                                fill="none"
                                style={{ marginLeft: 'auto' }}
                              >
                                <path
                                  d="M8.59 16.59L13.17 12L8.59 7.41L10 6L16 12L10 18L8.59 16.59Z"
                                  fill="#666"
                                />
                              </svg>
                            </div>
                          )
                        }

                        return (
                          <>
                            {/* Resource Filter Tabs */}
                            <div
                              className="chat-filters"
                              role="tablist"
                              style={{ marginBottom: '0.75rem' }}
                            >
                              <button
                                className={`chat-filter-btn ${
                                  resourceFilter === 'all' ? 'active' : ''
                                }`}
                                onClick={() => setResourceFilter('all')}
                                role="tab"
                                aria-selected={resourceFilter === 'all'}
                              >
                                All
                              </button>
                              <button
                                className={`chat-filter-btn ${
                                  resourceFilter === 'my-resources' ? 'active' : ''
                                }`}
                                onClick={() => setResourceFilter('my-resources')}
                                role="tab"
                                aria-selected={resourceFilter === 'my-resources'}
                              >
                                My Resources
                              </button>
                              <button
                                className={`chat-filter-btn ${
                                  resourceFilter === 'pending' ? 'active' : ''
                                }`}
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
                                filteredList.map((comb) => renderResourceItem(comb))
                              ) : (
                                <div className="library-empty-state">
                                  <p>
                                    {resourceFilter === 'all'
                                      ? 'No resources available.'
                                      : resourceFilter === 'my-resources'
                                        ? "You don't have access to any resources yet."
                                        : 'No pending requests.'}
                                  </p>
                                </div>
                              )}
                            </div>
                          </>
                        )
                      })()}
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
                      zIndex: 999,
                    }}
                    onClick={() => {
                      setShowCodeDialog(false)
                      setCodeInput('')
                      setCodeDialogGroupSubject(null)
                    }}
                  />
                  <div
                    className="library-upload-form"
                    style={{
                      position: 'fixed',
                      top: '50%',
                      left: '50%',
                      transform: 'translate(-50%, -50%)',
                      zIndex: 1000,
                      maxWidth: '500px',
                      width: '90%',
                    }}
                  >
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
                        <svg
                          width="24"
                          height="24"
                          viewBox="0 0 24 24"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z"
                            fill="#666"
                          />
                        </svg>
                      </button>
                    </div>
                    <div className="library-upload-body">
                      <p style={{ marginBottom: '16px', color: '#666' }}>
                        Enter the access code for{' '}
                        <strong>
                          {codeDialogGroupSubject.group} - {codeDialogGroupSubject.subject}
                        </strong>
                      </p>
                      <div className="library-form-field">
                        <label htmlFor="access-code" className="library-form-label">
                          Access Code *
                        </label>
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
                          onClick={submitStudentCode}
                          disabled={resourceActionBusy || !codeInput.trim()}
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
                      zIndex: 999,
                    }}
                    onClick={() => {
                      setShowJoinRequestDialog(false)
                      setJoinRequestGroupSubject(null)
                    }}
                  />
                  <div
                    className="library-upload-form"
                    style={{
                      position: 'fixed',
                      top: '50%',
                      left: '50%',
                      transform: 'translate(-50%, -50%)',
                      zIndex: 1000,
                      maxWidth: '500px',
                      width: '90%',
                    }}
                  >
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
                        <svg
                          width="24"
                          height="24"
                          viewBox="0 0 24 24"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z"
                            fill="#666"
                          />
                        </svg>
                      </button>
                    </div>
                    <div className="library-upload-body">
                      <p style={{ marginBottom: '16px', color: '#666' }}>
                        You don't have access to{' '}
                        <strong>
                          {joinRequestGroupSubject.group} - {joinRequestGroupSubject.subject}
                        </strong>
                        . Send a join request to the professor to access the resources.
                      </p>
                      <div className="library-upload-actions">
                        <button
                          className="library-upload-submit"
                          onClick={sendStudentResourceRequest}
                          disabled={resourceActionBusy}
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
                      zIndex: 999,
                    }}
                    onClick={() => {
                      setShowManageCodesDialog(false)
                      setEditingCodeKey(null)
                      setNewCodeInput('')
                    }}
                  />
                  <div
                    className="library-upload-form"
                    style={{
                      position: 'fixed',
                      top: '50%',
                      left: '50%',
                      transform: 'translate(-50%, -50%)',
                      zIndex: 1000,
                      maxWidth: '700px',
                      width: '90%',
                      maxHeight: '80vh',
                      overflowY: 'auto',
                    }}
                  >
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
                        <svg
                          width="24"
                          height="24"
                          viewBox="0 0 24 24"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z"
                            fill="#666"
                          />
                        </svg>
                      </button>
                    </div>
                    <div className="library-upload-body">
                      <p style={{ marginBottom: '20px', color: '#666' }}>
                        Set or edit access codes for group-subject combinations. Students need these
                        codes to access resources.
                      </p>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {(() => {
                          return [...ownedAssignments]
                            .sort((a, b) => {
                              if (a.groupName !== b.groupName)
                                return a.groupName.localeCompare(b.groupName)
                              return a.subject.localeCompare(b.subject)
                            })
                            .map((comb) => {
                              const key = `${comb.groupName}-${comb.subject}`
                              const currentCode = resourceAccessCodes[key] || ''
                              const isEditing = editingCodeKey === key

                              return (
                                <div
                                  key={key}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '1rem',
                                    padding: '1rem',
                                    background: '#f9f9f9',
                                    borderRadius: '8px',
                                  }}
                                >
                                  <div style={{ flex: 1 }}>
                                    <strong>
                                      {comb.groupName} - {comb.subject}
                                    </strong>
                                  </div>
                                  {isEditing ? (
                                    <>
                                      <input
                                        type="text"
                                        className="library-form-input"
                                        value={newCodeInput}
                                        onChange={(e) =>
                                          setNewCodeInput(e.target.value.toUpperCase())
                                        }
                                        placeholder="Enter code"
                                        style={{ width: '120px' }}
                                        autoFocus
                                      />
                                      <button
                                        className="library-upload-submit"
                                        onClick={async () => {
                                          if (!newCodeInput.trim()) return
                                          try {
                                            const response = await fetch(
                                              `/api/lecturer/assignments/${comb.id}/code`,
                                              {
                                                method: 'PUT',
                                                credentials: 'same-origin',
                                                headers: { 'Content-Type': 'application/json' },
                                                body: JSON.stringify({ code: newCodeInput.trim() }),
                                              },
                                            )
                                            const data = await response.json()
                                            if (!response.ok)
                                              throw new Error(
                                                data.error || 'Could not update code.',
                                              )
                                            setResourceAccessCodes((prev) => ({
                                              ...prev,
                                              [key]: data.assignment.code,
                                            }))
                                            setLecturerAssignments((prev) =>
                                              prev.map((item) =>
                                                item.id === comb.id
                                                  ? { ...item, code: data.assignment.code }
                                                  : item,
                                              ),
                                            )
                                            setEditingCodeKey(null)
                                            setNewCodeInput('')
                                          } catch (error) {
                                            notify(error.message)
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
                                      <div
                                        style={{
                                          minWidth: '100px',
                                          padding: '0.5rem',
                                          background: 'white',
                                          borderRadius: '4px',
                                          textAlign: 'center',
                                          fontWeight: '500',
                                        }}
                                      >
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
                      zIndex: 999,
                    }}
                    onClick={closeManageViewers}
                  />
                  <div
                    ref={viewerDialogRef}
                    tabIndex={-1}
                    className="library-upload-form viewer-dialog"
                    role="dialog"
                    aria-modal="true"
                    aria-label={viewerT('manageViewers')}
                    style={{
                      position: 'fixed',
                      top: '50%',
                      left: '50%',
                      transform: 'translate(-50%, -50%)',
                      zIndex: 1000,
                      maxWidth: '700px',
                      width: '90%',
                      maxHeight: '80vh',
                      overflowY: 'auto',
                    }}
                  >
                    <div className="library-upload-header">
                      <h3 className="library-upload-title">{viewerT('manageViewers')}</h3>
                      <button
                        className="library-upload-close"
                        onClick={closeManageViewers}
                        aria-label={viewerT('close')}
                      >
                        <svg
                          width="24"
                          height="24"
                          viewBox="0 0 24 24"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z"
                            fill="#666"
                          />
                        </svg>
                      </button>
                    </div>
                    <div
                      className="viewer-tabs"
                      role="tablist"
                      aria-label={viewerT('manageViewers')}
                    >
                      <button
                        type="button"
                        id="viewer-tab-viewers"
                        role="tab"
                        aria-controls="viewer-panel-viewers"
                        aria-selected={viewerTab === 'viewers'}
                        className={viewerTab === 'viewers' ? 'active' : ''}
                        onClick={() => setViewerTab('viewers')}
                      >
                        {viewerT('viewers')} ({viewerCount})
                      </button>
                      <button
                        type="button"
                        id="viewer-tab-requests"
                        role="tab"
                        aria-controls="viewer-panel-requests"
                        aria-selected={viewerTab === 'requests'}
                        className={viewerTab === 'requests' ? 'active' : ''}
                        onClick={() => {
                          setViewerTab('requests')
                          setAddViewerTarget(null)
                        }}
                      >
                        {viewerT('joinRequests')} (
                        {ownedJoinRequests.filter((request) => request.status === 'pending').length}
                        )
                      </button>
                    </div>
                    <div className="library-upload-body">
                      {viewerTab === 'viewers' ? (
                        <div
                          className="viewer-content"
                          id="viewer-panel-viewers"
                          role="tabpanel"
                          aria-labelledby="viewer-tab-viewers"
                        >
                          <div className="viewer-navigation">
                            {currentViewerSubject && (
                              <button
                                type="button"
                                className="viewer-back"
                                aria-label={viewerT('back')}
                                onClick={goBackInViewers}
                              >
                                <span aria-hidden="true">←</span> {viewerT('back')}
                              </button>
                            )}
                            <nav className="viewer-breadcrumb" aria-label={viewerT('subjects')}>
                              <span>{viewerT('subjects')}</span>
                              {currentViewerSubject && (
                                <>
                                  <span aria-hidden="true">›</span>
                                  <span>{currentViewerSubject.name}</span>
                                </>
                              )}
                              {currentViewerGroup && (
                                <>
                                  <span aria-hidden="true">›</span>
                                  <span>{currentViewerGroup.name}</span>
                                </>
                              )}
                            </nav>
                          </div>
                          {currentViewerGroup ? (
                            <>
                              <section className="viewer-section">
                                <div className="viewer-section-heading">
                                  <div>
                                    <h4>{currentViewerGroup.name}</h4>
                                    <span>
                                      {viewerT('viewersCount', {
                                        count: currentViewerGroup.viewers.length,
                                      })}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    className="viewer-add-button"
                                    aria-label={viewerT('addViewer')}
                                    onClick={() => {
                                      setAddViewerTarget(currentViewerGroup.id)
                                      setViewerSearch('')
                                    }}
                                  >
                                    + {viewerT('addViewer')}
                                  </button>
                                </div>
                                {renderViewerAddForm(currentViewerGroup.id)}
                                <div className="viewer-list">
                                  {renderViewerRows(currentViewerGroup.viewers)}
                                </div>
                              </section>
                              <section className="viewer-section">
                                <div className="viewer-section-heading">
                                  <div>
                                    <h4>{viewerT('otherViewers')}</h4>
                                    <span>
                                      {viewerT('viewersCount', {
                                        count: currentViewerGroup.otherViewers.length,
                                      })}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    className="viewer-add-button"
                                    aria-label={viewerT('addViewer')}
                                    onClick={() => {
                                      setAddViewerTarget(`other-${currentViewerGroup.id}`)
                                      setViewerSearch('')
                                    }}
                                  >
                                    + {viewerT('addViewer')}
                                  </button>
                                </div>
                                {renderViewerAddForm(`other-${currentViewerGroup.id}`)}
                                <div className="viewer-list">
                                  {renderViewerRows(currentViewerGroup.otherViewers)}
                                </div>
                              </section>
                            </>
                          ) : currentViewerSubject ? (
                            <section className="viewer-section">
                              <h4>{viewerT('groups')}</h4>
                              {currentViewerSubject.groups.length === 0 ? (
                                <p className="viewer-empty">{viewerT('noGroups')}</p>
                              ) : (
                                <div className="viewer-card-list">
                                  {currentViewerSubject.groups.map((group) => (
                                    <button
                                      type="button"
                                      className="viewer-card"
                                      key={group.id}
                                      aria-label={`${viewerT('openGroup', {
                                        name: group.name,
                                      })}, ${viewerT('viewersCount', {
                                        count: group.viewers.length,
                                      })}`}
                                      onClick={() => setViewerGroupId(group.id)}
                                    >
                                      <strong>{group.name}</strong>
                                      <span>
                                        {viewerT('viewersCount', { count: group.viewers.length })}
                                      </span>
                                      <span aria-hidden="true">›</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </section>
                          ) : (
                            <>
                              <section className="viewer-section">
                                <h4>{viewerT('subjects')}</h4>
                                {visibleViewerData.subjects.length === 0 ? (
                                  <p className="viewer-empty">{viewerT('noSubjects')}</p>
                                ) : (
                                  <div className="viewer-card-list">
                                    {visibleViewerData.subjects.map((subject) => (
                                      <button
                                        type="button"
                                        className="viewer-card"
                                        key={subject.id}
                                        aria-label={`${viewerT('openSubject', {
                                          name: subject.name,
                                        })}, ${viewerT('groupsCount', {
                                          count: subject.groups.length,
                                        })}`}
                                        onClick={() => {
                                          setViewerSubjectId(subject.id)
                                          setViewerGroupId(
                                            subject.groups.length === 1
                                              ? subject.groups[0].id
                                              : null,
                                          )
                                        }}
                                      >
                                        <strong>{subject.name}</strong>
                                        <span>
                                          {viewerT('groupsCount', { count: subject.groups.length })}
                                        </span>
                                        <span aria-hidden="true">›</span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </section>
                            </>
                          )}
                        </div>
                      ) : (
                        <div
                          id="viewer-panel-requests"
                          role="tabpanel"
                          aria-labelledby="viewer-tab-requests"
                        >
                          {ownedJoinRequests.length === 0 ? (
                            <p style={{ textAlign: 'center', color: '#666', padding: '2rem' }}>
                              {viewerT('noRequests')}
                            </p>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                              {[...ownedJoinRequests]
                                .sort((a, b) => new Date(b.date) - new Date(a.date))
                                .map((request) => {
                                  return (
                                    <div
                                      key={request.id}
                                      style={{
                                        padding: '1rem',
                                        background:
                                          request.status === 'pending'
                                            ? '#fff3cd'
                                            : request.status === 'approved'
                                              ? '#d4edda'
                                              : '#f8d7da',
                                        borderRadius: '8px',
                                        border: `1px solid ${
                                          request.status === 'pending'
                                            ? '#ffc107'
                                            : request.status === 'approved'
                                              ? '#28a745'
                                              : '#dc3545'
                                        }`,
                                      }}
                                    >
                                      <div
                                        style={{
                                          display: 'flex',
                                          justifyContent: 'space-between',
                                          alignItems: 'flex-start',
                                          marginBottom: '0.5rem',
                                        }}
                                      >
                                        <div>
                                          <strong>{request.studentName}</strong>
                                          <div
                                            style={{
                                              fontSize: '0.875rem',
                                              color: '#666',
                                              marginTop: '0.25rem',
                                            }}
                                          >
                                            {request.studentEmail}
                                          </div>
                                          <div
                                            style={{
                                              fontSize: '0.875rem',
                                              color: '#666',
                                              marginTop: '0.25rem',
                                            }}
                                          >
                                            {viewerT('requestedAccess', {
                                              group: request.group,
                                              subject: request.subject,
                                            })}
                                          </div>
                                          <div
                                            style={{
                                              fontSize: '0.75rem',
                                              color: '#999',
                                              marginTop: '0.5rem',
                                            }}
                                          >
                                            {new Date(request.date).toLocaleString(
                                              preferences.language === 'hy'
                                                ? 'hy-AM'
                                                : preferences.language === 'ru'
                                                  ? 'ru-RU'
                                                  : 'en-US',
                                            )}
                                          </div>
                                        </div>
                                        <span
                                          style={{
                                            padding: '0.25rem 0.75rem',
                                            borderRadius: '12px',
                                            fontSize: '0.75rem',
                                            fontWeight: '500',
                                            background:
                                              request.status === 'pending'
                                                ? '#ffc107'
                                                : request.status === 'approved'
                                                  ? '#28a745'
                                                  : '#dc3545',
                                            color: 'white',
                                          }}
                                        >
                                          {viewerT(request.status)}
                                        </span>
                                      </div>
                                      {request.status === 'pending' && (
                                        <div
                                          style={{
                                            display: 'flex',
                                            gap: '0.5rem',
                                            marginTop: '0.75rem',
                                          }}
                                        >
                                          <button
                                            className="library-upload-submit"
                                            onClick={() =>
                                              reviewLecturerRequest(request, 'approved')
                                            }
                                            disabled={resourceActionBusy}
                                            style={{
                                              padding: '0.5rem 1rem',
                                              fontSize: '0.9rem',
                                              background: '#28a745',
                                            }}
                                          >
                                            {viewerT('approve')}
                                          </button>
                                          <button
                                            className="library-upload-cancel"
                                            onClick={() =>
                                              reviewLecturerRequest(request, 'rejected')
                                            }
                                            disabled={resourceActionBusy}
                                            style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}
                                          >
                                            {viewerT('reject')}
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  )
                                })}
                            </div>
                          )}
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
                  <path
                    d="M19 12H5M12 19L5 12L12 5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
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
                    <img
                      src={displayedUser.avatar}
                      alt="Profile"
                      className="profile-avatar-img-large"
                    />
                  </div>
                  <div className="profile-details">
                    <div className="profile-details-header">
                      <h1 className="profile-name-large">
                        {displayedUser.name} {displayedUser.surname}
                      </h1>
                      <div className="profile-stats">
                        <div className="profile-stat-item">
                          <span className="profile-stat-number">{displayedUser.postsCount}</span>
                          <span className="profile-stat-label">Posts</span>
                        </div>
                        <div
                          className={`profile-stat-item ${!viewingUserId ? 'profile-stat-clickable' : ''}`}
                          onClick={!viewingUserId ? () => setShowConnectionsModal(true) : undefined}
                          role={!viewingUserId ? 'button' : undefined}
                          tabIndex={!viewingUserId ? 0 : undefined}
                          onKeyDown={
                            !viewingUserId
                              ? (event) => {
                                  if (event.key === 'Enter' || event.key === ' ') {
                                    event.preventDefault()
                                    setShowConnectionsModal(true)
                                  }
                                }
                              : undefined
                          }
                        >
                          <span className="profile-stat-number">{displayedUser.connections}</span>
                          <span className="profile-stat-label">Connections</span>
                        </div>
                      </div>
                    </div>
                    <p className="profile-id-large" style={{ marginTop: '0.25rem' }}>
                      {displayedUser.groupId}
                    </p>
                    {displayedUser.info && (
                      <p
                        className="profile-info-text-large"
                        style={{ marginTop: '0.25rem', marginBottom: '1rem' }}
                      >
                        {displayedUser.info}
                      </p>
                    )}
                    {viewingUserId && viewedProfile?.id === viewingUserId && (
                      <button
                        type="button"
                        className="profile-connection-action user-list-action-btn"
                        style={{ marginTop: '0.75rem' }}
                        disabled={connectionBusy}
                        onClick={() =>
                          handleConnectionAction(
                            viewingUserId,
                            viewedProfile.connectionState,
                            viewedProfile.connectionId,
                          )
                        }
                      >
                        {viewedProfile.connectionState === 'connected'
                          ? 'Remove Connection'
                          : viewedProfile.connectionState === 'request_sent'
                            ? 'Cancel Request'
                            : viewedProfile.connectionState === 'accept_request'
                              ? 'Accept Request'
                              : 'Connect'}
                      </button>
                    )}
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
                  <div className="profile-about-item">
                    <span className="profile-about-label">
                      {['professor', 'lecturer'].includes(String(displayedUser.role).toLowerCase())
                        ? 'Department:'
                        : 'Group:'}
                    </span>
                    <span className="profile-about-value">{displayedUser.groupId}</span>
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
                      {viewingUserId ? 'Activity' : 'My activity'}
                    </button>
                    {!viewingUserId && (
                      <button
                        className={`profile-tab ${profileTab === 'saved' ? 'active' : ''}`}
                        onClick={() => setProfileTab('saved')}
                      >
                        Saved Posts
                      </button>
                    )}
                  </div>
                </div>
                <div className="profile-posts-list" key={profileTab}>
                  {(() => {
                    let visiblePosts

                    if (profileTab === 'posts') {
                      visiblePosts = posts.filter(
                        (post) => post.authorId === (viewingUserId || signedInUserId),
                      )
                    } else if (profileTab === 'activity') {
                      visiblePosts = viewingUserId
                        ? viewedActivityPosts.map(
                            (item) => posts.find((post) => post.id === item.id) || item,
                          )
                        : posts
                            .filter(
                              (post) =>
                                post.likedByMe || post.commentedByMe || commentedPosts.has(post.id),
                            )
                            .sort(
                              (first, second) =>
                                (postInteractionTimestamps[second.id] ||
                                  new Date(second.lastInteractionAt || 0).getTime()) -
                                (postInteractionTimestamps[first.id] ||
                                  new Date(first.lastInteractionAt || 0).getTime()),
                            )
                    } else {
                      visiblePosts = posts.filter(
                        (post) => post.savedByMe || savedPosts.has(post.id),
                      )
                    }

                    return profileTab === 'activity' && viewingUserId && viewedActivityLoading ? (
                      <div className="profile-posts-empty">
                        <p>Loading activity...</p>
                      </div>
                    ) : visiblePosts.length ? (
                      visiblePosts.map(renderPostCard)
                    ) : (
                      <div className="profile-posts-empty">
                        <p>
                          {profileTab === 'saved'
                            ? 'No saved posts yet. Save posts to see them here.'
                            : profileTab === 'activity'
                              ? viewingUserId
                                ? 'No activity yet.'
                                : 'No activity yet. Posts you like or comment on appear here.'
                              : 'No posts yet.'}
                        </p>
                      </div>
                    )
                  })()}
                </div>
              </main>
            </div>

            {/* Connections and incoming requests */}
            {showConnectionsModal && (
              <div
                className="user-list-modal-overlay"
                onClick={() => setShowConnectionsModal(false)}
              >
                <div className="user-list-modal" onClick={(event) => event.stopPropagation()}>
                  <div className="user-list-modal-header">
                    <h2 className="user-list-modal-title">Connections</h2>
                    <button
                      className="user-list-modal-close"
                      onClick={() => setShowConnectionsModal(false)}
                      aria-label="Close connections"
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M18 6L6 18M6 6L18 18"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </div>
                  <div className="user-list-modal-content">
                    {incomingConnectionRequests.length > 0 && (
                      <>
                        <h3>Connection Requests</h3>
                        {incomingConnectionRequests.map((person) => (
                          <div key={`request-${person.id}`} className="user-list-item">
                            <img
                              src={person.avatar || '/assets/images/student.png'}
                              alt=""
                              className="user-list-avatar"
                            />
                            <div className="user-list-info">
                              <div className="user-list-name">
                                {person.name} {person.surname}
                              </div>
                              <div className="user-list-details">{person.email}</div>
                            </div>
                            <button
                              type="button"
                              className="user-list-action-btn"
                              disabled={connectionBusy}
                              onClick={() =>
                                handleConnectionAction(
                                  person.id,
                                  'accept_request',
                                  person.connectionId,
                                )
                              }
                            >
                              Accept Request
                            </button>
                          </div>
                        ))}
                      </>
                    )}
                    {connectionsList.map((person) => (
                      <div
                        key={person.id}
                        className="user-list-item user-list-item-clickable"
                        onClick={() => {
                          setViewingUserId(person.id)
                          setShowConnectionsModal(false)
                          setActiveNav('profile')
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            setViewingUserId(person.id)
                            setShowConnectionsModal(false)
                            setActiveNav('profile')
                          }
                        }}
                      >
                        <img
                          src={person.avatar || '/assets/images/student.png'}
                          alt=""
                          className="user-list-avatar"
                        />
                        <div className="user-list-info">
                          <div className="user-list-name">
                            {person.name} {person.surname}
                          </div>
                          <div className="user-list-details">
                            <span className="user-list-group">
                              {person.groupName || person.department}
                            </span>
                            <span className="user-list-email">{person.email}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="user-list-action-btn user-list-action-btn-danger"
                          disabled={connectionBusy}
                          onClick={(event) => {
                            event.stopPropagation()
                            handleConnectionAction(person.id, 'connected', person.connectionId)
                          }}
                        >
                          Remove Connection
                        </button>
                      </div>
                    ))}
                    {!connectionsList.length && <p>No connections yet.</p>}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : activeNav === 'messages' ? (
          <div className="messages-container">
            <aside className="chats-sidebar">
              <div className="chats-header">
                <div className="chats-header-title-row">
                  <h2 className="chats-title">Chats</h2>
                  <button
                    type="button"
                    className="chats-create-group"
                    aria-label="Create group chat"
                    title="Create group chat"
                    onClick={() => setGroupDialog('create')}
                  >
                    +
                  </button>
                </div>
                <div className="chats-search-wrapper" ref={searchResultsRef}>
                  <img
                    src="/assets/icons/search.svg"
                    alt="Search chats"
                    className="chats-search-icon"
                  />
                  <input
                    type="text"
                    placeholder="Search people and groups..."
                    className="chats-search-input"
                    aria-label="Search people and groups"
                    value={chatSearchQuery}
                    onChange={(e) => {
                      setChatSearchQuery(e.target.value)
                      setSearchResults([])
                      setShowSearchResults(true)
                    }}
                    onFocus={() => setShowSearchResults(true)}
                  />
                  {showSearchResults && (
                    <div className="chat-search-results">
                      {searchResults.length === 0 && (
                        <div className="chat-search-empty">No people or groups found</div>
                      )}
                      {searchResults.map((user, index) => (
                        <div key={`${user.type}-${user.id}`}>
                          {(index === 0 || searchResults[index - 1].category !== user.category) && (
                            <div className="chat-search-category">{user.category}</div>
                          )}
                          <div
                            className="chat-search-result-item"
                            onClick={() => handleSelectUserFromSearch(user)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                handleSelectUserFromSearch(user)
                              }
                            }}
                          >
                            <div className="chat-search-result-avatar">
                              {user.avatar === '#00357A' ||
                              user.avatar?.startsWith('/') ||
                              user.avatar?.startsWith('http') ? (
                                <img
                                  src={
                                    user.avatar === '#00357A'
                                      ? '/assets/images/Polytech_Logo.png'
                                      : user.avatar
                                  }
                                  alt={`${user.name} avatar`}
                                  className="chat-search-avatar-img"
                                />
                              ) : (
                                <svg
                                  width="40"
                                  height="40"
                                  viewBox="0 0 40 40"
                                  fill="none"
                                  aria-hidden="true"
                                >
                                  <circle cx="20" cy="20" r="20" fill={user.avatar || '#00357A'} />
                                  <path
                                    d="M20 12C17.79 12 16 13.79 16 16C16 18.21 17.79 20 20 20C22.21 20 24 18.21 24 16C24 13.79 22.21 12 20 12Z"
                                    fill="#FFFFFF"
                                  />
                                  <path
                                    d="M20 22C16.67 22 12 23.34 12 26.67V28H28V26.67C28 23.34 23.33 22 20 22Z"
                                    fill="#FFFFFF"
                                  />
                                </svg>
                              )}
                            </div>
                            <div className="chat-search-result-name">{user.name}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="chat-filters" role="tablist">
                  {CHAT_FILTERS.map((filter) => (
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
                {filteredChats.map((chat) => (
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
                    <button
                      type="button"
                      className="chat-avatar"
                      aria-label={
                        chat.isGroup ? `Open ${chat.name} chat` : `View ${chat.name}'s profile`
                      }
                      onClick={(event) => {
                        event.stopPropagation()
                        if (chat.isGroup) {
                          setSelectedChat(chat.id)
                        } else {
                          setViewingUserId(chat.recipientUserId)
                          setActiveNav('profile')
                        }
                      }}
                    >
                      {chat.avatar === '#00357A' ||
                      chat.avatar?.startsWith('/') ||
                      chat.avatar?.startsWith('http') ? (
                        <img
                          src={
                            chat.avatar === '#00357A'
                              ? '/assets/images/Polytech_Logo.png'
                              : chat.avatar
                          }
                          alt={`${chat.name} avatar`}
                          className="chat-avatar-img"
                        />
                      ) : (
                        <svg
                          width="40"
                          height="40"
                          viewBox="0 0 40 40"
                          fill="none"
                          aria-hidden="true"
                        >
                          <circle cx="20" cy="20" r="20" fill={chat.avatar} />
                          <path
                            d="M20 12C17.79 12 16 13.79 16 16C16 18.21 17.79 20 20 20C22.21 20 24 18.21 24 16C24 13.79 22.21 12 20 12Z"
                            fill="#FFFFFF"
                          />
                          <path
                            d="M20 22C16.67 22 12 23.34 12 26.67V28H28V26.67C28 23.34 23.33 22 20 22Z"
                            fill="#FFFFFF"
                          />
                        </svg>
                      )}
                      {!chat.isGroup && chat.online && (
                        <span className="chat-online-dot" aria-label="Online" title="Online" />
                      )}
                    </button>
                    <div className="chat-info">
                      <div className="chat-name-row">
                        <span className="chat-name">
                          {pinnedChats.has(chat.id) && (
                            <img
                              src="/assets/icons/pin.svg"
                              alt="Pinned"
                              className="chat-pin-icon"
                              width="14"
                              height="14"
                            />
                          )}
                          {chat.name}
                          {mutedChats.has(chat.id) && (
                            <span
                              className="chat-muted-indicator"
                              title="Notifications muted"
                              aria-label="Notifications muted"
                            >
                              🔕
                            </span>
                          )}
                        </span>
                        <span className="chat-time">{chat.time}</span>
                      </div>
                      <div className="chat-message-row">
                        <span className="chat-last-message">{chat.lastMessage}</span>
                        {chat.unreadCount > 0 && (
                          <span
                            className="chat-unread-count"
                            aria-label={`${chat.unreadCount} unread messages`}
                          >
                            {chat.unreadCount}
                          </span>
                        )}
                        {chat.sent && (
                          <span
                            className={`chat-list-status ${chat.read ? 'read' : chat.delivered ? 'delivered' : 'sent'}`}
                            role="img"
                            aria-label={chat.read ? 'Seen' : chat.delivered ? 'Delivered' : 'Sent'}
                            title={chat.read ? 'Seen' : chat.delivered ? 'Delivered' : 'Sent'}
                          >
                            <svg
                              viewBox={chat.read || chat.delivered ? '0 0 22 14' : '0 0 16 14'}
                              aria-hidden="true"
                            >
                              <path d="m1.5 7 4 4 9-9" />
                              {(chat.read || chat.delivered) && <path d="m9 10 2 1 9-9" />}
                            </svg>
                          </span>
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
                    <button
                      type="button"
                      className="message-header-left"
                      aria-label={
                        activeChat.isGroup
                          ? `View ${activeChat.name} group information`
                          : `View ${activeChat.name}'s profile information`
                      }
                      aria-expanded={chatInfoOpen}
                      onClick={() => {
                        setChatInfoSection('Media')
                        setChatInfoOpen((open) => !open)
                      }}
                    >
                      <div className="message-header-avatar">
                        {activeChat.avatar === '#00357A' ||
                        activeChat.avatar?.startsWith('/') ||
                        activeChat.avatar?.startsWith('http') ? (
                          <img
                            src={
                              activeChat.avatar === '#00357A'
                                ? '/assets/images/Polytech_Logo.png'
                                : activeChat.avatar
                            }
                            alt={`${activeChat.name} avatar`}
                            className="message-avatar-img"
                          />
                        ) : (
                          <svg
                            width="40"
                            height="40"
                            viewBox="0 0 40 40"
                            fill="none"
                            aria-hidden="true"
                          >
                            <circle cx="20" cy="20" r="20" fill={activeChat.avatar} />
                            <path
                              d="M20 12C17.79 12 16 13.79 16 16C16 18.21 17.79 20 20 20C22.21 20 24 18.21 24 16C24 13.79 22.21 12 20 12Z"
                              fill="#FFFFFF"
                            />
                            <path
                              d="M20 22C16.67 22 12 23.34 12 26.67V28H28V26.67C28 23.34 23.33 22 20 22Z"
                              fill="#FFFFFF"
                            />
                          </svg>
                        )}
                        {!activeChat.isGroup && activeChat.online && (
                          <span className="chat-online-dot" aria-label="Online" title="Online" />
                        )}
                      </div>
                      <div className="message-header-info">
                        <div className="message-header-name">
                          {activeChat.name}
                          {mutedChats.has(selectedChat) && (
                            <span className="chat-muted-indicator" title="Notifications muted">
                              🔕
                            </span>
                          )}
                        </div>
                        <div className="message-header-status">
                          {activeChat.isGroup ? 'Group chat' : activeChat.online ? 'Online' : ''}
                        </div>
                      </div>
                    </button>
                    <div className="message-header-actions">
                      <button
                        className="message-action-btn"
                        aria-label="Call"
                        onClick={() => {
                          setCallRecipient(activeChat)
                          setCallStatus('ready')
                          setCallElapsed(0)
                          callStartedAtRef.current = null
                          callEndingRef.current = false
                          setIsMicMuted(false)
                          setIsCameraOff(false)
                          setIsSpeakerOn(true)
                          setCurrentPage(PAGES.CALL)
                        }}
                      >
                        <img src="/assets/icons/phone-call.svg" alt="Call" width="20" height="20" />
                      </button>
                      <button
                        className="message-action-btn"
                        aria-label="Video call"
                        onClick={() => {
                          setCallRecipient(activeChat)
                          setCallStatus('ready')
                          setCallElapsed(0)
                          callStartedAtRef.current = null
                          callEndingRef.current = false
                          setIsMicMuted(false)
                          setIsCameraOff(false)
                          setIsSpeakerOn(true)
                          setCurrentPage(PAGES.VIDEO_CALL)
                        }}
                      >
                        <img
                          src="/assets/icons/video-camera-alt.svg"
                          alt="Video call"
                          width="20"
                          height="20"
                        />
                      </button>
                      <div className="chat-menu-container" ref={chatMenuRef}>
                        <button
                          className="message-action-btn"
                          aria-label="More options"
                          onClick={() => setShowChatMenu(!showChatMenu)}
                        >
                          <img
                            src="/assets/icons/menu-dots.svg"
                            alt="More"
                            width="20"
                            height="20"
                          />
                        </button>
                        {showChatMenu && (
                          <div className="chat-menu-dropdown">
                            <button
                              className="chat-menu-item"
                              onClick={() => saveChatPreference(activeChat, 'pinned')}
                            >
                              <img src="/assets/icons/pin.svg" alt="Pin" width="16" height="16" />
                              <span>{pinnedChats.has(selectedChat) ? 'Unpin' : 'Pin'}</span>
                            </button>
                            <button
                              className="chat-menu-item"
                              onClick={() => saveChatPreference(activeChat, 'muted')}
                            >
                              <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                              >
                                <path d="M11 5L6 9H2v6h4l5 4V5zM19 9l-6 6M13 9l6 6" />
                              </svg>
                              <span>{mutedChats.has(selectedChat) ? 'Unmute' : 'Mute'}</span>
                            </button>
                            <button
                              className="chat-menu-item"
                              onClick={() => saveChatPreference(activeChat, 'archived')}
                            >
                              <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                              >
                                <path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4" />
                              </svg>
                              <span>
                                {archivedChats.has(selectedChat) ? 'Unarchive' : 'Archive'}
                              </span>
                            </button>
                            <button
                              className="chat-menu-item chat-menu-item-danger"
                              onClick={handleDeleteChat}
                              aria-label="Delete chat for me"
                            >
                              <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                              >
                                <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              </svg>
                              <span>Delete for me</span>
                            </button>
                            {activeChat?.isGroup && (
                              <button
                                className="chat-menu-item chat-menu-item-danger"
                                onClick={() => handleGroupExit()}
                              >
                                <span>Leave group</span>
                              </button>
                            )}
                            {activeChat?.canDeleteGroup && (
                              <button
                                className="chat-menu-item chat-menu-item-danger"
                                onClick={() => handleGroupExit(true)}
                              >
                                <span>Delete group for everyone</span>
                              </button>
                            )}
                            {activeChat && !activeChat.isGroup && (
                              <button
                                className="chat-menu-item chat-menu-item-danger"
                                onClick={handleBlockUser}
                              >
                                <svg
                                  width="16"
                                  height="16"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                >
                                  <circle cx="12" cy="12" r="10" />
                                  <path d="M4.93 4.93l14.14 14.14" />
                                </svg>
                                <span>
                                  {blockedUsers.some(
                                    (user) =>
                                      user.name === activeChat.name ||
                                      user.email === activeChat.email,
                                  )
                                    ? 'Unblock User'
                                    : 'Block User'}
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <div
                    className="messages-area"
                    ref={messagesAreaRef}
                    role="log"
                    aria-live="polite"
                    aria-label="Chat messages"
                  >
                    {activeChat &&
                      activeChat.messages.length > 0 &&
                      (() => {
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
                    {activeChat &&
                      activeChat.messages.map((msg, index) => {
                        const isGroupChat = activeChat.isGroup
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

                        if (msg.call) {
                          const duration = formatCallDuration(msg.call.durationSeconds)
                          const callType = msg.call.type === 'video' ? 'Video' : 'Voice'
                          return (
                            <div key={msg.id} className="message-call-event">
                              <img
                                src={`/assets/icons/${msg.call.type === 'video' ? 'video-camera-alt' : 'phone-call'}.svg`}
                                alt=""
                                aria-hidden="true"
                              />
                              <div>
                                <strong>
                                  {msg.sender === 'me' ? 'Outgoing' : 'Incoming'} {callType} Call
                                  ended
                                </strong>
                                <span>
                                  Duration {duration} · {displayTime}
                                </span>
                              </div>
                            </div>
                          )
                        }

                        const senderName =
                          msg.senderName ||
                          (msg.sender === 'me' ? `${accountData.name} ${accountData.surname}` : '')
                        const mediaKind = chatMediaKind(msg.mediaType, msg.mediaUrl)

                        // Determine if this is part of a consecutive message group
                        const prevMessage = index > 0 ? activeChat.messages[index - 1] : null
                        const nextMessage =
                          index < activeChat.messages.length - 1
                            ? activeChat.messages[index + 1]
                            : null

                        const sameSender = (other) =>
                          other &&
                          !other.call &&
                          (isGroupChat
                            ? other.senderId === msg.senderId
                            : other.sender === msg.sender) &&
                          Math.abs(new Date(other.timestamp).getTime() - messageDate.getTime()) <=
                            300000
                        const isFirstInGroup = !sameSender(prevMessage)
                        const isLastInGroup = !sameSender(nextMessage)
                        const showAvatar = isGroupChat && msg.sender === 'them' && isLastInGroup
                        const isDifferentUser = isFirstInGroup && Boolean(prevMessage)

                        // Determine check mark status
                        const getStatusIcon = () => {
                          if (msg.sender !== 'me') return null
                          if (messageStatus === 'read' || messageStatus === 'delivered') {
                            return (
                              <span
                                className={`message-check-marks ${messageStatus}`}
                                role="img"
                                aria-label={messageStatus === 'read' ? 'Seen' : 'Delivered'}
                                title={messageStatus === 'read' ? 'Seen' : 'Delivered'}
                              >
                                <svg viewBox="0 0 22 14" aria-hidden="true">
                                  <path d="M1.5 7.5 5 11l6-7" />
                                  <path d="m9 10 2 1 9-9" />
                                </svg>
                              </span>
                            )
                          }
                          if (messageStatus === 'sent') {
                            return (
                              <span
                                className="message-check-marks sent"
                                role="img"
                                aria-label="Sent"
                                title="Sent"
                              >
                                <svg viewBox="0 0 16 14" aria-hidden="true">
                                  <path d="m1.5 7 4 4 9-9" />
                                </svg>
                              </span>
                            )
                          }
                          return null
                        }

                        return (
                          <div
                            key={msg.id}
                            className={`message-wrapper message-appear ${
                              isGroupChat && msg.sender === 'them' ? 'group-message' : ''
                            } ${isDifferentUser ? 'message-different-user' : ''} ${
                              isFirstInGroup ? 'message-first-in-group' : ''
                            } ${isLastInGroup ? 'message-last-in-group' : ''}`}
                          >
                            {isGroupChat && msg.sender === 'them' && (
                              <div className="group-message-avatar-container">
                                {showAvatar && (
                                  <div className="group-message-avatar">
                                    {msg.senderAvatar?.startsWith('/') ||
                                    msg.senderAvatar?.startsWith('http') ? (
                                      <img
                                        src={msg.senderAvatar}
                                        alt={`${senderName || 'Member'} avatar`}
                                        className="group-message-avatar-img"
                                      />
                                    ) : (
                                      <svg
                                        width="32"
                                        height="32"
                                        viewBox="0 0 40 40"
                                        fill="none"
                                        aria-hidden="true"
                                      >
                                        <circle cx="20" cy="20" r="20" fill="#00357A" />
                                        <path
                                          d="M20 12C17.79 12 16 13.79 16 16C16 18.21 17.79 20 20 20C22.21 20 24 18.21 24 16C24 13.79 22.21 12 20 12Z"
                                          fill="#FFFFFF"
                                        />
                                        <path
                                          d="M20 22C16.67 22 12 23.34 12 26.67V28H28V26.67C28 23.34 23.33 22 20 22Z"
                                          fill="#FFFFFF"
                                        />
                                      </svg>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                            <div className="group-message-content">
                              <div
                                className={`message-bubble ${
                                  msg.sender === 'me' ? 'sent' : 'received'
                                } ${isGroupChat && msg.sender === 'them' ? 'group-bubble' : ''} ${
                                  !isFirstInGroup ? 'message-continued' : ''
                                } ${msg.sharedPost ? 'shared-post-message' : ''}`}
                              >
                                {isGroupChat && senderName && isFirstInGroup && (
                                  <div className="group-message-sender-name-label">
                                    {senderName}
                                  </div>
                                )}
                                {msg.mediaUrl &&
                                  (mediaKind ? (
                                    <button
                                      type="button"
                                      className="message-file message-file-preview"
                                      aria-label={`Open ${msg.mediaName || mediaKind}`}
                                      onClick={() =>
                                        setChatMediaPreview({
                                          url: msg.mediaUrl,
                                          name: msg.mediaName || `Shared ${mediaKind}`,
                                          kind: mediaKind,
                                          chatId: activeChat.id,
                                        })
                                      }
                                    >
                                      {mediaKind === 'image' && <img src={msg.mediaUrl} alt="" />}
                                      {mediaKind === 'video' && (
                                        <span className="message-video-preview">
                                          <video
                                            src={msg.mediaUrl}
                                            preload="metadata"
                                            muted
                                            playsInline
                                          />
                                          <span aria-hidden="true">▶</span>
                                        </span>
                                      )}
                                      {mediaKind === 'audio' && (
                                        <span>▶ {msg.mediaName || 'Audio'}</span>
                                      )}
                                    </button>
                                  ) : (
                                    <a className="message-file" href={msg.mediaUrl} download>
                                      📎 {msg.mediaName || 'Download file'}
                                    </a>
                                  ))}
                                <div
                                  className={`message-text ${
                                    msg.sharedPost ? 'has-shared-post' : ''
                                  }`}
                                >
                                  {msg.sharedPost ? (
                                    <SharedPostCard post={msg.sharedPost} />
                                  ) : (
                                    msg.text || ''
                                  )}
                                  <span className="message-inline-meta">
                                    {getStatusIcon()}
                                    <span className="message-time">{displayTime}</span>
                                  </span>
                                </div>
                              </div>
                              {msg.id.startsWith('db-message-') && (
                                <div
                                  className={`message-reaction-row ${msg.sender === 'me' ? 'own' : ''}`}
                                >
                                  {msg.reactions?.map((reaction) => (
                                    <button
                                      key={reaction.emoji}
                                      type="button"
                                      className={`message-reaction-chip ${reaction.reactedByMe ? 'selected' : ''}`}
                                      aria-label={`${reaction.emoji} reaction, ${reaction.count}${reaction.reactedByMe ? ', yours' : ''}`}
                                      aria-pressed={reaction.reactedByMe}
                                      disabled={reactionBusy}
                                      onClick={() =>
                                        handleMessageReaction(activeChat, msg, reaction.emoji)
                                      }
                                    >
                                      {reaction.emoji} <span>{reaction.count}</span>
                                    </button>
                                  ))}
                                  <button
                                    type="button"
                                    className="message-react-button"
                                    aria-label="React to message"
                                    aria-expanded={
                                      reactionPickerMessageId === `${activeChat.id}:${msg.id}`
                                    }
                                    onClick={() =>
                                      setReactionPickerMessageId((current) =>
                                        current === `${activeChat.id}:${msg.id}`
                                          ? null
                                          : `${activeChat.id}:${msg.id}`,
                                      )
                                    }
                                  >
                                    ☺
                                  </button>
                                  {reactionPickerMessageId === `${activeChat.id}:${msg.id}` && (
                                    <div
                                      className="message-reaction-choices"
                                      aria-label="Choose reaction"
                                    >
                                      {['👍', '❤️', '😂', '😮', '😢'].map((emoji) => (
                                        <button
                                          key={emoji}
                                          type="button"
                                          aria-label={`React ${emoji}`}
                                          disabled={reactionBusy}
                                          onClick={() =>
                                            handleMessageReaction(activeChat, msg, emoji)
                                          }
                                        >
                                          {emoji}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    <div ref={messagesEndRef} />
                  </div>
                  <div className="message-input-area">
                    {messageMedia && (
                      <div className="message-attachment-preview">
                        <img src="/assets/icons/paperclip.svg" alt="" width="16" height="16" />
                        <span>{messageMedia.name}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${messageMedia.name}`}
                          onClick={() => setMessageMedia(null)}
                        >
                          ×
                        </button>
                      </div>
                    )}
                    <div className="message-attach-wrapper" style={{ position: 'relative' }}>
                      <input
                        type="file"
                        ref={messageFileInputRef}
                        onChange={handleMessageFileChange}
                        style={{ display: 'none' }}
                        aria-label="Attach file"
                      />
                      <button
                        className="message-attach-btn"
                        aria-label="Attach file"
                        onClick={handleMessageFileClick}
                      >
                        <img
                          src="/assets/icons/paperclip.svg"
                          alt="Attach file"
                          width="20"
                          height="20"
                        />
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
                          disabled={sendingMessage || (!messageInput.trim() && !messageMedia)}
                          style={{
                            backgroundColor: messageMedia ? '#00357A' : 'transparent',
                            opacity: messageInput.trim() || messageMedia ? 1 : 0.5,
                            cursor: messageInput.trim() || messageMedia ? 'pointer' : 'default',
                          }}
                        >
                          <img
                            src="/assets/icons/paper-plane.svg"
                            alt=""
                            width="20"
                            height="20"
                            style={{
                              filter: messageMedia ? 'brightness(0) invert(1)' : 'none',
                              opacity: messageMedia ? 1 : messageInput.trim() ? 1 : 0.5,
                            }}
                          />
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              ) : null}
            </main>
            <aside
              className={`chat-detail-sidebar ${chatInfoOpen && activeChat ? 'open' : ''}`}
              aria-label="Conversation information"
            >
              {chatInfoOpen && activeChat && (
                <div className="chat-detail-inner">
                  <div className="chat-detail-heading">
                    <h2>{activeChat.isGroup ? 'Group info' : 'Profile'}</h2>
                    <button
                      type="button"
                      className="chat-detail-close"
                      aria-label="Close conversation information"
                      onClick={() => setChatInfoOpen(false)}
                    >
                      ×
                    </button>
                  </div>
                  <div className="chat-detail-profile">
                    <img src={activeChat.avatar} alt="" className="chat-detail-avatar" />
                    <h3>{activeChat.name}</h3>
                    {!activeChat.isGroup && (
                      <>
                        {activeChat.role && <p>{activeChat.role}</p>}
                        {activeChat.groupName && <p>{activeChat.groupName}</p>}
                        {activeChat.email && <p>{activeChat.email}</p>}
                      </>
                    )}
                  </div>
                  {activeChat.isGroup && (
                    <section className="chat-detail-members" aria-label="Group members">
                      <div className="chat-detail-members-heading">
                        <h3>Members ({activeChat.members.length})</h3>
                        {activeChat.canManageMembers && (
                          <button type="button" onClick={() => setGroupDialog('add')}>
                            Add member
                          </button>
                        )}
                      </div>
                      {activeChat.members.map((member) => (
                        <div className="chat-detail-member" key={member.id}>
                          <img src={member.avatar || '/assets/images/student.png'} alt="" />
                          <div>
                            <strong>{member.name || member.email}</strong>
                            <span>{member.email}</span>
                          </div>
                          {activeChat.canManageMembers && member.id !== signedInUserId && (
                            <button
                              type="button"
                              className="chat-detail-remove-member"
                              aria-label={`Remove ${member.name} from group`}
                              onClick={() => removeGroupMember(activeChat, member)}
                            >
                              <img src="/assets/icons/trash.svg" alt="" />
                            </button>
                          )}
                        </div>
                      ))}
                      <div className="chat-detail-group-actions">
                        <button type="button" onClick={() => handleGroupExit()}>
                          Leave group
                        </button>
                        {activeChat.canDeleteGroup && (
                          <button type="button" onClick={() => handleGroupExit(true)}>
                            Delete group for everyone
                          </button>
                        )}
                      </div>
                    </section>
                  )}
                  <div className="chat-detail-tabs" role="tablist" aria-label="Shared content">
                    {['Media', 'Files', 'Voice', 'Links'].map((section) => (
                      <button
                        key={section}
                        type="button"
                        role="tab"
                        aria-selected={chatInfoSection === section}
                        className={chatInfoSection === section ? 'active' : ''}
                        onClick={() => setChatInfoSection(section)}
                      >
                        {section}
                      </button>
                    ))}
                  </div>
                  <div className="chat-detail-content" role="tabpanel">
                    {chatSharedContent[chatInfoSection].length ? (
                      chatSharedContent[chatInfoSection].map((item) => {
                        const kind = chatMediaKind(item.type, item.url)
                        return (chatInfoSection === 'Media' || chatInfoSection === 'Voice') &&
                          kind ? (
                          <button
                            key={item.id}
                            type="button"
                            className="chat-detail-media-button"
                            aria-label={`Open ${item.label}`}
                            onClick={() =>
                              setChatMediaPreview({
                                url: item.url,
                                name: item.label,
                                kind,
                                chatId: activeChat.id,
                              })
                            }
                          >
                            {kind === 'image' ? (
                              <img src={item.url} alt="" />
                            ) : (
                              <span>▶ {item.label}</span>
                            )}
                          </button>
                        ) : (
                          <a
                            key={item.id}
                            href={item.url}
                            {...(chatInfoSection === 'Files'
                              ? { download: true }
                              : { target: '_blank', rel: 'noopener noreferrer' })}
                          >
                            {item.label}
                          </a>
                        )
                      })
                    ) : (
                      <p>No {chatInfoSection.toLowerCase()} shared in this conversation.</p>
                    )}
                  </div>
                </div>
              )}
            </aside>
            {groupDialog && (
              <GroupChatDialog
                chat={groupDialog === 'add' ? activeChat : null}
                onClose={() => setGroupDialog(null)}
                onSaved={async (chatId) => {
                  await reloadChats()
                  setSelectedChat(chatId)
                  if (groupDialog === 'create') setChatInfoOpen(false)
                }}
              />
            )}
            {chatMediaPreview && (
              <ChatMediaViewer media={chatMediaPreview} onClose={closeChatMediaPreview} />
            )}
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
                <div className="post-creation-header">
                  <img src={profilePhoto} alt="Your profile" className="post-creation-avatar" />
                  <button
                    className="post-creation-input-trigger"
                    type="button"
                    onClick={() => openPostComposer()}
                  >
                    Start a post...
                  </button>
                </div>
                <div className="post-creation-actions">
                  <button
                    className="post-creation-action-btn"
                    type="button"
                    onClick={() => openPostComposer('media')}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                      <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" fill="#70B5F9" />
                    </svg>
                    <span>Media</span>
                  </button>
                  <button
                    className="post-creation-action-btn"
                    type="button"
                    onClick={() => openPostComposer('quiz')}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"
                        fill="#9C27B0"
                      />
                    </svg>
                    <span>Quiz</span>
                  </button>
                  <button
                    className="post-creation-action-btn"
                    type="button"
                    onClick={() => openPostComposer('announcement')}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-7 12h-2v-2h2v2zm0-4h-2V6h2v4z"
                        fill="#FF9800"
                      />
                    </svg>
                    <span>Announcement</span>
                  </button>
                </div>
              </div>

              {showPostModal && (
                <PostComposer
                  initialType={postComposerType}
                  onClose={() => setShowPostModal(false)}
                  onPublished={(post) =>
                    setPosts((current) => [post, ...current.filter((item) => item.id !== post.id)])
                  }
                  isLecturer={userType === 'professor'}
                  profilePhoto={profilePhoto}
                  accountName={`${accountData.name} ${accountData.surname}`}
                />
              )}
              <div className="post-feed" role="feed" aria-label="Posts">
                {!posts.length && (
                  <div className="post-card">
                    <p>No posts yet. Start a conversation with your first post.</p>
                  </div>
                )}
                {posts
                  .filter(
                    (post) =>
                      post.authorId ||
                      userType !== 'student' ||
                      !post.audience ||
                      post.audience === 'Anyone' ||
                      post.audience === accountData.groupId,
                  )
                  .map((post) => renderPostCard(post))}
              </div>
            </main>
            <aside className="dashboard-right-sidebar">
              <div className="recommended-users-section">
                <h3 className="recommended-users-title">People you may know</h3>
                <div className="recommended-users-list">
                  {recommendedUsers.slice(0, recommendationLimit).map((user) => (
                    <div key={user.id} className="recommended-user-card">
                      <button
                        type="button"
                        className="recommended-user-header recommended-user-profile-link"
                        aria-label={`View ${user.name} ${user.surname}'s profile`}
                        onClick={() => openPublicProfile(user)}
                      >
                        <img src={user.avatar} alt="" className="recommended-user-avatar" />
                        <div className="recommended-user-info">
                          <div className="recommended-user-name">
                            {user.name} {user.surname}
                          </div>
                          <div className="recommended-user-group">
                            {user.role}
                            {user.groupName
                              ? ` · ${user.groupName}`
                              : user.department
                                ? ` · ${user.department}`
                                : ''}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        className={`recommended-user-action-btn ${
                          user.connectionState !== 'connect' ? 'connected-state' : ''
                        }`}
                        disabled={connectionBusy}
                        onClick={() =>
                          handleConnectionAction(user.id, user.connectionState, user.connectionId)
                        }
                      >
                        {user.connectionState === 'request_sent'
                          ? 'Cancel Request'
                          : user.connectionState === 'accept_request'
                            ? 'Accept Request'
                            : user.connectionState === 'connected'
                              ? 'Remove Connection'
                              : 'Connect'}
                      </button>
                    </div>
                  ))}
                  {!recommendedUsers.length && (
                    <p className="recommended-users-empty">No people to suggest yet.</p>
                  )}
                </div>
                {recommendedUsers.length > recommendationLimit && (
                  <button
                    className="recommended-users-show-more"
                    onClick={() => setRecommendationLimit((current) => current + 5)}
                  >
                    Show more
                  </button>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>
    )
  }

  // Confirm account deletion using the current password.
  if (currentPage === PAGES.DELETE_ACCOUNT_CONFIRM) {
    return (
      <div className="app">
        <header className="header">
          <div className="header-content">
            <div className="logo-container">
              <img src="/assets/images/Polytech_Logo.png" alt="NPUA Logo" className="logo-image" />
            </div>
            <h1 className="site-name">NPUAverse.am</h1>
          </div>
        </header>
        <main className="main-content">
          <div className="login-card">
            <h2 className="login-title">Delete Account</h2>
            <p className="forgot-password-description">
              Your account and personal details will be removed. Existing posts, resources,
              comments, and messages will remain under the name Deleted User.
            </p>
            <label htmlFor="delete-account-password" className="settings-label">
              Confirm with your current password
            </label>
            <input
              id="delete-account-password"
              className="input-field"
              type="password"
              autoComplete="current-password"
              value={deleteAccountPassword}
              onChange={(event) => setDeleteAccountPassword(event.target.value)}
            />
            {deleteAccountError && (
              <p className="error-message" role="alert">
                {deleteAccountError}
              </p>
            )}
            <button
              className="signin-button"
              style={{ backgroundColor: '#d32f2f' }}
              disabled={!deleteAccountPassword || deleteAccountBusy}
              onClick={handleDeleteAccount}
            >
              {deleteAccountBusy ? 'Deleting...' : 'Delete Account'}
            </button>
            <button
              className="signin-button"
              style={{
                backgroundColor: 'transparent',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)',
                marginTop: '0.5rem',
              }}
              onClick={() => {
                setDeleteAccountPassword('')
                setDeleteAccountError('')
                setCurrentPage(PAGES.DASHBOARD)
                if (userType === 'admin') setAdminActiveNav('settings')
                else {
                  setActiveNav('settings')
                  setSelectedSetting('security')
                }
              }}
            >
              Cancel
            </button>
          </div>
        </main>
      </div>
    )
  }

  // Render Call Page
  if (currentPage === PAGES.CALL || currentPage === PAGES.VIDEO_CALL) {
    if (!callRecipient) {
      setCurrentPage(PAGES.DASHBOARD)
      setActiveNav('messages')
      return null
    }

    return (
      <CallPreview
        isVideoCall={currentPage === PAGES.VIDEO_CALL}
        callRecipient={callRecipient}
        endCall={endCall}
        callStatus={callStatus}
        callElapsed={callElapsed}
        isCameraOff={isCameraOff}
        profilePhoto={profilePhoto}
        isMicMuted={isMicMuted}
        setIsMicMuted={setIsMicMuted}
        setIsCameraOff={setIsCameraOff}
        isSpeakerOn={isSpeakerOn}
        setIsSpeakerOn={setIsSpeakerOn}
        startPreview={() => {
          callStartedAtRef.current = Date.now()
          setCallStatus('connected')
        }}
      />
    )
  }

  // Render Forgot Password Page
  if (currentPage === PAGES.FORGOT_PASSWORD) {
    return (
      <div className="app">
        <header className="header">
          <div className="header-content">
            <div className="logo-container">
              <img src="/assets/images/Polytech_Logo.png" alt="NPUA Logo" className="logo-image" />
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
                  Enter your email address and we'll send you a verification code to reset your
                  password.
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
                        setForgotPasswordErrors((prev) => ({
                          ...prev,
                          email: validateEmail(e.target.value),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setForgotPasswordErrors((prev) => ({
                        ...prev,
                        email: validateEmail(forgotPasswordEmail),
                      }))
                    }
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
                <button type="submit" className="signin-button" disabled={authBusy}>
                  Send Verification Code
                </button>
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
                  If an account exists for <strong>{forgotPasswordEmail}</strong>, a{' '}
                  {VERIFICATION_CODE_LENGTH}-digit code has been sent. Please enter it below.
                </p>
                {resetNotice && (
                  <p className="code-hint" role="status">
                    {resetNotice}
                  </p>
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
                          const pastedData = e.clipboardData
                            .getData('text')
                            .replace(/\D/g, '')
                            .slice(0, VERIFICATION_CODE_LENGTH)
                          if (pastedData.length === VERIFICATION_CODE_LENGTH) {
                            handleCodeInput(0, pastedData)
                          }
                        }}
                        className={`verification-code-input ${
                          forgotPasswordErrors.code ? 'error' : ''
                        }`}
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
                  <p className="code-hint">Enter the code sent to your email</p>
                </div>
                <CodeVerificationActions
                  expiresAt={resetCodeExpiresAt}
                  resendAvailableAt={resetResendAvailableAt}
                  busy={authBusy}
                  onResend={handleForgotPasswordEmail}
                />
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
                      setForgotPasswordErrors((prev) => ({
                        ...prev,
                        password: validateNewPassword(e.target.value),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setForgotPasswordErrors((prev) => ({
                      ...prev,
                      password: validateNewPassword(newPassword),
                    }))
                  }
                  error={forgotPasswordErrors.password}
                  placeholder="New Password"
                  show={showNewPassword}
                  onToggle={() => setShowNewPassword(!showNewPassword)}
                  id="new-password"
                  hint={PASSWORD_POLICY_HINT}
                />
                <PasswordInput
                  value={confirmNewPassword}
                  onChange={(e) => {
                    const value = e.target.value
                    setConfirmNewPassword(value)
                    if (forgotPasswordErrors.confirmPassword) {
                      setForgotPasswordErrors((prev) => ({
                        ...prev,
                        confirmPassword:
                          newPassword !== value ? VALIDATION_MESSAGES.PASSWORDS_MISMATCH : '',
                      }))
                    }
                  }}
                  onBlur={() =>
                    setForgotPasswordErrors((prev) => ({
                      ...prev,
                      confirmPassword: !confirmNewPassword
                        ? VALIDATION_MESSAGES.CONFIRM_PASSWORD_REQUIRED
                        : newPassword !== confirmNewPassword
                          ? VALIDATION_MESSAGES.PASSWORDS_MISMATCH
                          : '',
                    }))
                  }
                  error={forgotPasswordErrors.confirmPassword}
                  placeholder="Confirm New Password"
                  show={showConfirmNewPassword}
                  onToggle={() => setShowConfirmNewPassword(!showConfirmNewPassword)}
                  id="confirm-new-password"
                />
                <button type="submit" className="signin-button" disabled={authBusy}>
                  Reset Password
                </button>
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
        <AuthFooter />
      </div>
    )
  }

  if (currentPage === PAGES.CHOOSE_ROLE && pendingRoleUser) {
    return (
      <div className="app">
        <header className="header">
          <div className="header-content">
            <div className="logo-container">
              <img src="/assets/images/Polytech_Logo.png" alt="NPUA Logo" className="logo-image" />
            </div>
            <h1 className="site-name">NPUAverse.am</h1>
          </div>
        </header>
        <main className="main-content">
          <div className="login-card">
            <h2 className="login-title">Choose your role</h2>
            <div className="login-form">
              {pendingRoleUser.roles.map((role) => (
                <button
                  key={role}
                  type="button"
                  className="signin-button"
                  onClick={() => activateRole(pendingRoleUser, role)}
                >
                  Continue as{' '}
                  {role === 'lecturer'
                    ? 'Lecturer'
                    : role === 'admin'
                      ? 'Administrator'
                      : 'Student'}
                </button>
              ))}
              <button type="button" className="signup-text" onClick={handleLogout}>
                Sign out
              </button>
            </div>
          </div>
        </main>
        <AuthFooter />
      </div>
    )
  }

  // Render Sign In / Sign Up Page
  return (
    <div className="app">
      <header className="header">
        <div className="header-content">
          <div className="logo-container">
            <img src="/assets/images/Polytech_Logo.png" alt="NPUA Logo" className="logo-image" />
          </div>
          <h1 className="site-name">NPUAverse.am</h1>
        </div>
      </header>
      <main className="main-content">
        <div
          className={`login-card ${
            currentPage === PAGES.SIGNUP && signUpStep === 2 ? 'verification-card' : ''
          }`}
        >
          {currentPage === PAGES.SIGNIN ? (
            <>
              <div className="signin-brand" aria-hidden="true">
                <img src="/assets/images/Polytech_Logo.png" alt="" />
              </div>
              <h2 className="login-title">Sign in</h2>
              <form
                onSubmit={adminCodeMode ? handleAdminCode : handleSignIn}
                className="login-form"
              >
                {resetSuccess && (
                  <div className="auth-success-notice" role="status">
                    <span className="auth-success-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none">
                        <path
                          d="m5 12 4.5 4.5L19 7"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    <span className="auth-success-copy">
                      <strong>Password updated</strong>
                      <span>{resetSuccess}</span>
                    </span>
                  </div>
                )}
                <div className="input-group">
                  <input
                    type="email"
                    id="email"
                    placeholder={`youremail${POLYTECH_EMAIL_DOMAIN}`}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      setAdminCode('')
                      if (signInErrors.email) {
                        setSignInErrors((prev) => ({
                          ...prev,
                          email: validateEmail(e.target.value),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setSignInErrors((prev) => ({
                        ...prev,
                        email: validateEmail(email),
                      }))
                    }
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
                {adminCodeMode ? (
                  adminCodeEmail === email.trim() && (
                    <>
                      <p className="forgot-password-description" role="status">
                        {adminCodeNotice}
                      </p>
                      <input
                        className="input-field"
                        aria-label="Admin sign-in code"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={adminCode}
                        onChange={(event) => setAdminCode(event.target.value.replace(/\D/g, ''))}
                      />
                    </>
                  )
                ) : (
                  <PasswordInput
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      if (signInErrors.password) {
                        setSignInErrors((prev) => ({
                          ...prev,
                          password: validatePassword(e.target.value),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setSignInErrors((prev) => ({
                        ...prev,
                        password: validatePassword(password),
                      }))
                    }
                    error={signInErrors.password}
                    placeholder="Password"
                    show={showPassword}
                    onToggle={() => setShowPassword(!showPassword)}
                    id="password"
                  />
                )}
                {authMessage && (
                  <span className="error-message" role="alert">
                    {authMessage}
                  </span>
                )}
                <button type="submit" className="signin-button" disabled={authBusy}>
                  {adminCodeMode
                    ? adminCode
                      ? 'Verify code'
                      : 'Send admin sign-in code'
                    : 'Sign in'}
                </button>
                <div className="signup-link">
                  <button
                    type="button"
                    className="signup-text"
                    disabled={authBusy}
                    onClick={() => {
                      setAdminCodeMode(!adminCodeMode)
                      setAdminCodeEmail('')
                      setAdminCode('')
                      setAdminCodeNotice('')
                      setAuthMessage('')
                    }}
                  >
                    {adminCodeMode ? 'Use password' : 'Admin sign-in with a code'}
                  </button>
                </div>
                <div className="signup-link forgot-password-link">
                  <a
                    href="#"
                    className="signup-text"
                    onClick={(e) => {
                      e.preventDefault()
                      setAuthMessage('')
                      setResetSuccess('')
                      setCurrentPage(PAGES.FORGOT_PASSWORD)
                    }}
                  >
                    Forgot password?
                  </a>
                </div>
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
                {USER_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    className={`profile-icon-toggle ${signUpUserType === type ? 'active' : ''}`}
                    onClick={() => {
                      setSignUpUserType(type)
                      setSignUpStep(1)
                      setSignUpData({
                        name: '',
                        surname: '',
                        email: '',
                        password: '',
                        confirmPassword: '',
                      })
                      setSignUpEmailVerificationCode(Array(VERIFICATION_CODE_LENGTH).fill(''))
                      setSignUpEmailVerified(false)
                    }}
                    aria-label={type === 'professor' ? 'lecturer' : type}
                    role="radio"
                    aria-checked={signUpUserType === type}
                  >
                    <div className="profile-icon-image-wrapper">
                      <img
                        src={
                          type === 'admin'
                            ? '/assets/images/costumer-service.png'
                            : `/assets/images/${type}.png`
                        }
                        alt={type === 'professor' ? 'lecturer' : type}
                        className="profile-icon-image"
                      />
                    </div>
                    <span className="icon-label">
                      {type === 'professor'
                        ? 'Lecturer'
                        : type.charAt(0).toUpperCase() + type.slice(1)}
                    </span>
                  </button>
                ))}
              </div>
              <form onSubmit={handleSignUp} className="login-form">
                {authMessage && (
                  <span className="error-message" role="alert">
                    {authMessage}
                  </span>
                )}
                {signUpNotice && signUpStep === 2 && (
                  <p className="code-hint" role="status">
                    {signUpNotice}
                  </p>
                )}
                {signUpStep === 1 && (
                  <>
                    <div className="input-group">
                      <input
                        type="email"
                        id="signup-email"
                        placeholder={`youremail${POLYTECH_EMAIL_DOMAIN}`}
                        value={signUpData.email}
                        onChange={(e) => {
                          setSignUpData((prev) => ({ ...prev, email: e.target.value }))
                          if (signUpErrors.email) {
                            setSignUpErrors((prev) => ({
                              ...prev,
                              email: validateEmail(e.target.value),
                            }))
                          }
                        }}
                        onBlur={() =>
                          setSignUpErrors((prev) => ({
                            ...prev,
                            email: validateEmail(signUpData.email),
                          }))
                        }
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
                    <button type="submit" className="signin-button" disabled={authBusy}>
                      Verify Email
                    </button>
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
                    <div className="input-group">
                      <div className="verification-code-container">
                        {signUpEmailVerificationCode.map((digit, index) => (
                          <input
                            key={index}
                            type="text"
                            id={`signup-code-${index}`}
                            className={`verification-code-input ${
                              signUpErrors.code ? 'error' : ''
                            }`}
                            value={digit}
                            onChange={(e) => handleSignUpCodeInput(index, e.target.value)}
                            onKeyDown={(e) => handleSignUpCodeKeyDown(index, e)}
                            onPaste={(e) => {
                              e.preventDefault()
                              const pastedData = e.clipboardData
                                .getData('text')
                                .replace(/\D/g, '')
                                .slice(0, VERIFICATION_CODE_LENGTH)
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
                      <p className="code-hint">Enter the code sent to your email</p>
                    </div>
                    <CodeVerificationActions
                      expiresAt={signUpCodeExpiresAt}
                      resendAvailableAt={signUpResendAvailableAt}
                      busy={authBusy}
                      onResend={handleSignUpEmailSubmit}
                    />
                    <div className="signup-link">
                      <a
                        href="#"
                        className="signup-text"
                        onClick={(e) => {
                          e.preventDefault()
                          setSignUpStep(1)
                          setSignUpEmailVerificationCode(Array(VERIFICATION_CODE_LENGTH).fill(''))
                          setSignUpErrors((prev) => ({ ...prev, code: '' }))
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
                        onChange={(e) =>
                          setSignUpData((prev) => ({
                            ...prev,
                            name: e.target.value,
                          }))
                        }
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
                        onChange={(e) =>
                          setSignUpData((prev) => ({
                            ...prev,
                            surname: e.target.value,
                          }))
                        }
                        className="input-field"
                        required
                        aria-label="Last name"
                      />
                    </div>
                    <PasswordInput
                      value={signUpData.password}
                      onChange={(e) => {
                        setSignUpData((prev) => ({ ...prev, password: e.target.value }))
                        if (signUpErrors.password) {
                          setSignUpErrors((prev) => ({
                            ...prev,
                            password: validateNewPassword(e.target.value),
                          }))
                        }
                      }}
                      onBlur={() =>
                        setSignUpErrors((prev) => ({
                          ...prev,
                          password: validateNewPassword(signUpData.password),
                        }))
                      }
                      error={signUpErrors.password}
                      placeholder="Password"
                      show={showSignUpPassword}
                      onToggle={() => setShowSignUpPassword(!showSignUpPassword)}
                      id="signup-password"
                      hint={PASSWORD_POLICY_HINT}
                    />
                    <PasswordInput
                      value={signUpData.confirmPassword}
                      onChange={(e) => {
                        setSignUpData((prev) => ({ ...prev, confirmPassword: e.target.value }))
                        if (signUpErrors.confirmPassword) {
                          setSignUpErrors((prev) => ({
                            ...prev,
                            confirmPassword:
                              signUpData.password !== e.target.value
                                ? VALIDATION_MESSAGES.PASSWORDS_MISMATCH
                                : '',
                          }))
                        }
                      }}
                      onBlur={() =>
                        setSignUpErrors((prev) => ({
                          ...prev,
                          confirmPassword: !signUpData.confirmPassword
                            ? VALIDATION_MESSAGES.CONFIRM_PASSWORD_REQUIRED
                            : signUpData.password !== signUpData.confirmPassword
                              ? VALIDATION_MESSAGES.PASSWORDS_MISMATCH
                              : '',
                        }))
                      }
                      error={signUpErrors.confirmPassword}
                      placeholder="Confirm Password"
                      show={showConfirmPassword}
                      onToggle={() => setShowConfirmPassword(!showConfirmPassword)}
                      id="confirm-password"
                    />
                    <button type="submit" className="signin-button" disabled={authBusy}>
                      Sign up
                    </button>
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
      <AuthFooter />
    </div>
  )
}

export default App
