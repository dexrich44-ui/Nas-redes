import React, { useState, useEffect } from 'react';
import { 
  BrowserRouter as Router, 
  Routes, 
  Route, 
  Navigate,
  useNavigate,
  Link,
  useParams
} from 'react-router-dom';
import { 
  ref, 
  uploadBytes, 
  getDownloadURL 
} from 'firebase/storage';
import { 
  auth, 
  db, 
  storage,
  signInWithGoogle, 
  logout, 
  OperationType, 
  handleFirestoreError 
} from './firebase';
import { 
  onAuthStateChanged, 
  User as FirebaseUser 
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  collection, 
  query, 
  orderBy, 
  limit, 
  onSnapshot, 
  addDoc, 
  deleteDoc,
  getDocs,
  serverTimestamp,
  updateDoc,
  increment,
  arrayUnion,
  arrayRemove,
  writeBatch,
  where,
  getDocsFromServer
} from 'firebase/firestore';
import { 
  Layout, 
  Home, 
  User, 
  Music, 
  Video, 
  MessageSquare, 
  TrendingUp, 
  PlusCircle, 
  Heart, 
  MessageCircle, 
  Share2, 
  LogOut, 
  Search,
  Bell,
  UserCircle,
  Mic2,
  Disc,
  Users,
  Send,
  Check,
  X,
  MessageSquareText,
  ChevronRight,
  Eye,
  Lock,
  ShoppingBag,
  Zap,
  Settings,
  Globe,
  ArrowUpCircle,
  FileText,
  ShieldCheck,
  CreditCard,
  Trash2,
  BarChart3,
  PieChart,
  Activity,
  Image as ImageIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from './lib/utils';

// --- Types ---
interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  bio?: string;
  role: 'artist' | 'fan' | 'producer';
  category?: string;
  location?: string;
  links?: string[];
  followersCount: number;
  followingCount: number;
  totalViews: number;
  age: number;
  continent: string;
  isMonetizationEnabled: boolean;
  ageVerificationStatus?: 'none' | 'pending' | 'verified' | 'rejected';
  idDocumentUrl?: string;
  language?: 'pt' | 'en' | 'umb' | 'kimb' | 'kik' | 'cuan';
  createdAt: any;
}

interface Post {
  id: string;
  authorUid: string;
  authorName: string;
  authorPhoto: string;
  content: string;
  mediaUrl?: string;
  mediaType: 'image' | 'video' | 'audio' | 'none';
  likesCount: number;
  commentsCount: number;
  viewsCount: number;
  price?: number;
  isSponsored?: boolean;
  createdAt: any;
}

interface Purchase {
  id: string;
  buyerUid: string;
  sellerUid: string;
  postId: string;
  amount: number;
  createdAt: any;
}

interface Story {
  id: string;
  authorUid: string;
  authorName: string;
  authorPhoto: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  createdAt: any;
  expiresAt: any;
}

interface Notification {
  id: string;
  toUid: string;
  fromUid: string;
  fromName: string;
  fromPhoto: string;
  type: 'like' | 'follow' | 'share';
  postId?: string;
  read: boolean;
  createdAt: any;
}

// --- Helpers ---
const createNotification = async (toUid: string, fromUid: string, fromName: string, fromPhoto: string, type: 'like' | 'follow' | 'share', postId?: string) => {
  if (toUid === fromUid) return; // Don't notify yourself
  try {
    await addDoc(collection(db, 'notifications'), {
      toUid,
      fromUid,
      fromName,
      fromPhoto,
      type,
      postId: postId || null,
      read: false,
      createdAt: serverTimestamp()
    });
  } catch (error) {
    console.error("Error creating notification:", error);
  }
};

// --- Components ---

const Navbar: React.FC<{ 
  user: FirebaseUser | null, 
  profile: UserProfile | null, 
  isLite: boolean, 
  setIsLite: (v: boolean) => void,
  onCreateClick: () => void 
}> = ({ user, profile, isLite, setIsLite, onCreateClick }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const navigate = useNavigate();
  const unreadCount = notifications.filter(n => !n.read).length;

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'notifications'),
      where('toUid', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setNotifications(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification)));
    });
    return () => unsubscribe();
  }, [user]);

  const markAsRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch (error) {
      console.error("Error marking notification as read:", error);
    }
  };

  return (
    <nav className="fixed top-0 left-0 right-0 h-16 bg-black/80 backdrop-blur-md border-b border-white/10 z-50 px-4 flex items-center justify-between">
      <Link to="/" className="flex items-center gap-2">
        <div className="w-10 h-10 bg-gradient-to-br from-purple-600 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/20">
          <TrendingUp className="text-white w-6 h-6" />
        </div>
        <div className="flex flex-col">
          <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400 hidden sm:block leading-none uppercase tracking-tighter">
            NAS REDES
          </span>
          {isLite && <span className="text-[10px] font-black text-purple-500 uppercase tracking-widest hidden sm:block">Lite Mode</span>}
        </div>
      </Link>

      <div className="flex-1 max-w-md mx-4 hidden md:block">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
          <input 
            type="text" 
            placeholder={profile?.language === 'en' ? "Search artists, songs..." : "Pesquisar artistas, músicas..."}
            className="w-full bg-white/5 border border-white/10 rounded-full py-2 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all"
          />
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button 
          onClick={() => setIsLite(!isLite)}
          className={cn(
            "p-2 rounded-xl border transition-all flex items-center gap-2",
            isLite ? "bg-purple-600 border-purple-500 text-white shadow-lg shadow-purple-500/20" : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
          )}
          title={isLite ? "Desativar Lite Mode" : "Ativar Lite Mode"}
        >
          <Zap className={cn("w-5 h-5", isLite ? "fill-current" : "")} />
          <span className="text-xs font-bold hidden sm:block">{isLite ? 'Lite ON' : 'Lite Mode'}</span>
        </button>
        {user ? (
          <>
            <div className="relative">
              <button 
                onClick={() => setShowNotifications(!showNotifications)}
                className="p-2 text-gray-400 hover:text-white transition-colors relative"
              >
                <Bell className="w-6 h-6" />
                {unreadCount > 0 && (
                  <span className="absolute top-2 right-2 w-2 h-2 bg-purple-500 rounded-full border-2 border-black"></span>
                )}
              </button>

              <AnimatePresence>
                {showNotifications && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 mt-2 w-80 bg-zinc-900 border border-white/10 rounded-3xl shadow-2xl overflow-hidden z-[60]"
                  >
                    <div className="p-4 border-b border-white/5 flex items-center justify-between">
                      <h3 className="text-sm font-black uppercase tracking-widest text-white">Notificações</h3>
                      <span className="text-[10px] font-bold text-gray-500">{unreadCount} novas</span>
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                      {notifications.length > 0 ? (
                        notifications.map(n => (
                          <div 
                            key={n.id} 
                            onClick={() => {
                              markAsRead(n.id);
                              if (n.postId) navigate(`/profile/${n.toUid}`); // Simplified navigation
                              setShowNotifications(false);
                            }}
                            className={cn(
                              "p-4 border-b border-white/5 hover:bg-white/5 transition-colors cursor-pointer flex gap-3 items-start",
                              !n.read ? "bg-purple-500/5" : ""
                            )}
                          >
                            <img src={n.fromPhoto} alt="" className="w-10 h-10 rounded-full object-cover border border-white/10" />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs text-white">
                                <span className="font-bold">@{n.fromName}</span> {
                                  n.type === 'like' ? 'curtiu a tua publicação' :
                                  n.type === 'follow' ? 'começou a seguir-te' :
                                  'partilhou a tua publicação'
                                }
                              </p>
                              <span className="text-[10px] text-gray-500 mt-1 block">
                                {n.createdAt?.seconds ? formatDistanceToNow(new Date(n.createdAt.seconds * 1000), { addSuffix: true, locale: ptBR }) : 'agora'}
                              </span>
                            </div>
                            {!n.read && <div className="w-2 h-2 bg-purple-500 rounded-full mt-2" />}
                          </div>
                        ))
                      ) : (
                        <div className="p-8 text-center text-gray-500 text-sm">Sem notificações</div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            
            <button 
              onClick={onCreateClick}
              className="p-2 text-purple-500 hover:text-purple-400 transition-colors"
              title="Nova Publicação"
            >
              <ArrowUpCircle className="w-7 h-7" />
            </button>

            <Link to="/settings" className="p-2 text-gray-400 hover:text-white transition-colors">
              <Settings className="w-6 h-6" />
            </Link>

            <Link to={`/profile/${user.uid}`} className="flex items-center gap-2 group">
              <div className="w-8 h-8 rounded-full overflow-hidden border border-white/20 group-hover:border-purple-500 transition-colors">
                <img src={user.photoURL || ''} alt={user.displayName || ''} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              </div>
              <span className="text-sm font-medium text-gray-300 group-hover:text-white hidden sm:block">
                {profile?.displayName || user.displayName}
              </span>
            </Link>
            <button onClick={logout} className="p-2 text-gray-400 hover:text-red-500 transition-colors">
              <LogOut className="w-5 h-5" />
            </button>
          </>
        ) : (
          <button 
            onClick={signInWithGoogle}
            className="bg-white text-black px-4 py-2 rounded-full text-sm font-bold hover:bg-gray-200 transition-colors"
          >
            Entrar
          </button>
        )}
      </div>
    </nav>
  );
};

const Sidebar = () => {
  const menuItems = [
    { icon: Home, label: 'Início', path: '/' },
    { icon: TrendingUp, label: 'Explorar', path: '/explore' },
    { icon: Music, label: 'Músicas', path: '/music' },
    { icon: Video, label: 'Vídeos', path: '/videos' },
    { icon: Users, label: 'Comunidade', path: '/community' },
    { icon: MessageSquareText, label: 'Mensagens', path: '/messages' },
    { icon: Settings, label: 'Definições', path: '/settings' },
  ];

  return (
    <aside className="fixed left-0 top-16 bottom-0 w-64 border-r border-white/10 p-4 hidden lg:block">
      <div className="space-y-2">
        {menuItems.map((item) => (
          <Link 
            key={item.label} 
            to={item.path}
            className="flex items-center gap-3 px-4 py-3 rounded-xl text-gray-400 hover:text-white hover:bg-white/5 transition-all group"
          >
            <item.icon className="w-5 h-5 group-hover:scale-110 transition-transform" />
            <span className="font-medium">{item.label}</span>
          </Link>
        ))}
      </div>

      <div className="mt-8 pt-8 border-t border-white/10">
        <h3 className="px-4 text-xs font-bold text-gray-500 uppercase tracking-widest mb-4">
          Categorias
        </h3>
        <div className="space-y-1">
          {['Música', 'Dança', 'Produção', 'Conteúdo'].map((cat) => (
            <button key={cat} className="w-full text-left px-4 py-2 text-sm text-gray-400 hover:text-purple-400 transition-colors">
              # {cat}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
};

const StoryViewer: React.FC<{ stories: Story[], initialIndex: number, onClose: () => void }> = ({ stories, initialIndex, onClose }) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const story = stories[currentIndex];

  useEffect(() => {
    setProgress(0);
    const duration = 5000; // 5 seconds per story
    const interval = 50;
    const step = (interval / duration) * 100;

    const timer = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          if (currentIndex < stories.length - 1) {
            setCurrentIndex(currentIndex + 1);
            return 0;
          } else {
            onClose();
            return 100;
          }
        }
        return prev + step;
      });
    }, interval);

    return () => clearInterval(timer);
  }, [currentIndex, stories.length, onClose]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[200] bg-black flex items-center justify-center"
    >
      <div className="relative w-full max-w-lg h-full sm:h-[90vh] sm:rounded-3xl overflow-hidden bg-gray-900">
        {/* Progress Bars */}
        <div className="absolute top-4 left-4 right-4 z-30 flex gap-1">
          {stories.map((_, idx) => (
            <div key={idx} className="h-1 flex-1 bg-white/20 rounded-full overflow-hidden">
              <div 
                className="h-full bg-white transition-all duration-50"
                style={{ 
                  width: idx === currentIndex ? `${progress}%` : idx < currentIndex ? '100%' : '0%' 
                }}
              />
            </div>
          ))}
        </div>

        {/* Header */}
        <div className="absolute top-8 left-4 right-4 z-30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full border-2 border-purple-500 p-0.5">
              <img src={story.authorPhoto} className="w-full h-full rounded-full object-cover" alt="" />
            </div>
            <span className="text-white font-bold shadow-sm">{story.authorName}</span>
          </div>
          <button onClick={onClose} className="p-2 text-white/80 hover:text-white">
            <X className="w-8 h-8" />
          </button>
        </div>

        {/* Media */}
        <div className="w-full h-full flex items-center justify-center">
          {story.mediaType === 'image' ? (
            <img src={story.mediaUrl} className="w-full h-full object-contain" alt="" />
          ) : (
            <video src={story.mediaUrl} autoPlay playsInline className="w-full h-full object-contain" />
          )}
        </div>

        {/* Navigation Controls */}
        <div className="absolute inset-0 flex">
          <div 
            className="w-1/3 h-full cursor-pointer" 
            onClick={() => currentIndex > 0 && setCurrentIndex(currentIndex - 1)}
          />
          <div 
            className="w-2/3 h-full cursor-pointer" 
            onClick={() => {
              if (currentIndex < stories.length - 1) {
                setCurrentIndex(currentIndex + 1);
              } else {
                onClose();
              }
            }}
          />
        </div>
      </div>
    </motion.div>
  );
};

const StoryBar: React.FC<{ user: FirebaseUser, profile: UserProfile | null }> = ({ user, profile }) => {
  const [stories, setStories] = useState<Story[]>([]);
  const [viewingStories, setViewingStories] = useState<Story[] | null>(null);
  const [initialStoryIndex, setInitialStoryIndex] = useState(0);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    const now = new Date();
    const q = query(
      collection(db, 'stories'),
      where('expiresAt', '>', now),
      orderBy('expiresAt', 'desc')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const storiesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Story[];
      // Group by author for the bar, but keep individual stories for viewing
      setStories(storiesData);
    });
    return () => unsubscribe();
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const type = file.type.split('/')[0] as 'image' | 'video';
      const storageRef = ref(storage, `stories/${user.uid}/${Date.now()}_${file.name}`);
      const uploadResult = await uploadBytes(storageRef, file);
      const mediaUrl = await getDownloadURL(uploadResult.ref);

      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 24);

      await addDoc(collection(db, 'stories'), {
        authorUid: user.uid,
        authorName: profile?.displayName || user.displayName,
        authorPhoto: user.photoURL,
        mediaUrl,
        mediaType: type,
        createdAt: serverTimestamp(),
        expiresAt: expiresAt
      });
    } catch (error) {
      console.error("Error uploading story:", error);
    } finally {
      setUploading(false);
    }
  };

  // Unique authors for the bar
  const authors = Array.from(new Set(stories.map(s => s.authorUid)));
  const uniqueStories = authors.map(uid => stories.find(s => s.authorUid === uid)!);

  return (
    <div className="flex gap-4 overflow-x-auto pb-4 mb-6 no-scrollbar">
      {/* Create Story */}
      <div className="flex-shrink-0 flex flex-col items-center gap-2">
        <button 
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="relative w-16 h-16 rounded-full border-2 border-dashed border-purple-500/50 flex items-center justify-center hover:border-purple-500 transition-all group"
        >
          {uploading ? (
            <div className="w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <img src={user.photoURL || ''} className="w-full h-full rounded-full object-cover opacity-50 group-hover:opacity-70" alt="" />
              <div className="absolute bottom-0 right-0 bg-purple-600 rounded-full p-1 border-2 border-black">
                <PlusCircle className="w-3 h-3 text-white" />
              </div>
            </>
          )}
        </button>
        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-tighter">O Teu Story</span>
        <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*,video/*" className="hidden" />
      </div>

      {/* Stories List */}
      {uniqueStories.map((story) => (
        <button 
          key={story.id}
          onClick={() => {
            const authorStories = stories.filter(s => s.authorUid === story.authorUid);
            setViewingStories(authorStories);
            setInitialStoryIndex(0);
          }}
          className="flex-shrink-0 flex flex-col items-center gap-2"
        >
          <div className="w-16 h-16 rounded-full p-1 border-2 border-purple-600 animate-pulse-slow">
            <img src={story.authorPhoto} className="w-full h-full rounded-full object-cover border-2 border-black" alt="" />
          </div>
          <span className="text-[10px] font-bold text-white truncate w-16 text-center">{story.authorName}</span>
        </button>
      ))}

      <AnimatePresence>
        {viewingStories && (
          <StoryViewer 
            stories={viewingStories} 
            initialIndex={initialStoryIndex} 
            onClose={() => setViewingStories(null)} 
          />
        )}
      </AnimatePresence>
    </div>
  );
};

const SponsorshipModal: React.FC<{ post: Post, onClose: () => void }> = ({ post, onClose }) => {
  const [loading, setLoading] = useState(false);
  const [method, setMethod] = useState<'multicaixa' | 'visa'>('multicaixa');
  const [accountNumber, setAccountNumber] = useState('');
  const [password, setPassword] = useState('');
  const [amount, setAmount] = useState<number>(2500);
  const [step, setStep] = useState<'details' | 'payment'>('details');

  const handleSponsor = async () => {
    if (!accountNumber || !password) {
      alert('Por favor, preencha os dados bancários.');
      return;
    }
    setLoading(true);
    try {
      await updateDoc(doc(db, 'posts', post.id), {
        isSponsored: true
      });
      // Record the transaction
      await addDoc(collection(db, 'transactions'), {
        postId: post.id,
        authorUid: post.authorUid,
        amount,
        method,
        accountNumber: accountNumber.replace(/.(?=.{4})/g, '*'), // Mask account number
        type: 'sponsorship',
        createdAt: serverTimestamp()
      });
      onClose();
    } catch (error) {
      console.error("Error sponsoring post:", error);
    } finally {
      setLoading(false);
    }
  };

  const amounts = [1000, 2500, 5000, 10000, 25000];

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[300] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <motion.div 
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="bg-gray-900 border border-white/10 rounded-3xl p-8 max-w-md w-full shadow-2xl"
      >
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-2xl font-black text-white uppercase tracking-tighter">Patrocinar Post</h3>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full transition-colors">
            <X className="w-6 h-6 text-gray-400" />
          </button>
        </div>

        {step === 'details' ? (
          <div className="space-y-6">
            <p className="text-gray-400 text-sm">
              Escolhe o valor do patrocínio para aumentar o alcance do teu conteúdo.
            </p>

            <div className="grid grid-cols-2 gap-3">
              {amounts.map((a) => (
                <button
                  key={a}
                  onClick={() => setAmount(a)}
                  className={cn(
                    "py-4 rounded-2xl border-2 font-bold transition-all",
                    amount === a ? "border-purple-500 bg-purple-500/10 text-white" : "border-white/5 bg-white/5 text-gray-400 hover:border-white/20"
                  )}
                >
                  {a.toLocaleString()} AOA
                </button>
              ))}
            </div>

            <div className="space-y-4">
              <label className="block text-sm font-medium text-gray-300">Método de Pagamento</label>
              <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={() => setMethod('multicaixa')}
                  className={cn(
                    "p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2",
                    method === 'multicaixa' ? "border-purple-500 bg-purple-500/10" : "border-white/5 bg-white/5 hover:border-white/20"
                  )}
                >
                  <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center font-bold text-white text-xs">MCX</div>
                  <span className="text-white text-xs font-bold">Multicaixa</span>
                </button>
                <button 
                  onClick={() => setMethod('visa')}
                  className={cn(
                    "p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2",
                    method === 'visa' ? "border-purple-500 bg-purple-500/10" : "border-white/5 bg-white/5 hover:border-white/20"
                  )}
                >
                  <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center font-bold text-blue-800 text-xs italic">VISA</div>
                  <span className="text-white text-xs font-bold">Visa</span>
                </button>
              </div>
            </div>

            <button 
              onClick={() => setStep('payment')}
              className="w-full bg-purple-600 text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-purple-700 transition-all shadow-xl shadow-purple-500/20"
            >
              Continuar para Pagamento
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-white/5 p-4 rounded-2xl border border-white/5 flex items-center justify-between">
              <span className="text-gray-400 text-sm">Total a Pagar:</span>
              <span className="text-white font-black text-xl">{amount.toLocaleString()} AOA</span>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Número da Conta / IBAN</label>
                <div className="relative">
                  <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 w-5 h-5" />
                  <input 
                    type="text"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="0000 0000 0000 0000"
                    className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Senha / PIN</label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 w-5 h-5" />
                  <input 
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••"
                    className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button 
                onClick={() => setStep('details')}
                className="flex-1 bg-white/5 text-white py-4 rounded-2xl font-bold hover:bg-white/10 transition-all"
              >
                Voltar
              </button>
              <button 
                onClick={handleSponsor}
                disabled={loading || !accountNumber || !password}
                className="flex-[2] bg-gradient-to-r from-purple-600 to-indigo-600 text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:opacity-90 transition-all disabled:opacity-50 shadow-xl shadow-purple-500/20"
              >
                {loading ? 'A processar...' : 'Pagar e Patrocinar'}
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};

const PostCard: React.FC<{ post: Post, isLite?: boolean }> = ({ post, isLite }) => {
  const [liked, setLiked] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [viewed, setViewed] = useState(false);
  const [purchased, setPurchased] = useState(false);
  const [buying, setBuying] = useState(false);
  const [showSponsorModal, setShowSponsorModal] = useState(false);

  useEffect(() => {
    if (!auth.currentUser || !post.price || post.price <= 0 || post.authorUid === auth.currentUser.uid) {
      setPurchased(true);
      return;
    }

    const q = query(
      collection(db, 'purchases'),
      where('buyerUid', '==', auth.currentUser.uid),
      where('postId', '==', post.id)
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        setPurchased(true);
      }
    });

    return () => unsubscribe();
  }, [post.id, post.price, post.authorUid]);

  const handlePurchase = async () => {
    if (!auth.currentUser) return;
    setBuying(true);
    try {
      await addDoc(collection(db, 'purchases'), {
        buyerUid: auth.currentUser.uid,
        sellerUid: post.authorUid,
        postId: post.id,
        amount: post.price || 0,
        createdAt: serverTimestamp()
      });
      setPurchased(true);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'purchases');
    } finally {
      setBuying(false);
    }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/profile/${post.authorUid}`;
    navigator.clipboard.writeText(url).then(() => {
      setShowToast(true);
      setTimeout(() => setShowToast(false), 2000);
    });
    
    if (auth.currentUser) {
      await createNotification(
        post.authorUid,
        auth.currentUser.uid,
        auth.currentUser.displayName || 'Utilizador',
        auth.currentUser.photoURL || '',
        'share',
        post.id
      );
    }
  };

  const handleLike = async () => {
    if (!auth.currentUser) return;
    setLiked(!liked);
    try {
      await updateDoc(doc(db, 'posts', post.id), {
        likesCount: increment(liked ? -1 : 1)
      });
      if (!liked) {
        await createNotification(
          post.authorUid,
          auth.currentUser.uid,
          auth.currentUser.displayName || 'Utilizador',
          auth.currentUser.photoURL || '',
          'like',
          post.id
        );
      }
    } catch (error) {
      console.error("Error liking post:", error);
    }
  };

  const handleDelete = async () => {
    if (!auth.currentUser || auth.currentUser.uid !== post.authorUid) return;
    if (!window.confirm('Tens a certeza que queres eliminar esta publicação?')) return;
    
    try {
      await deleteDoc(doc(db, 'posts', post.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `posts/${post.id}`);
    }
  };

  useEffect(() => {
    if (!viewed && post.mediaType === 'video') {
      const incrementView = async () => {
        try {
          await updateDoc(doc(db, 'posts', post.id), {
            viewsCount: increment(1)
          });
          // Also increment user's total views
          await updateDoc(doc(db, 'users', post.authorUid), {
            totalViews: increment(1)
          });
          setViewed(true);
        } catch (error) {
          console.error("Error incrementing view:", error);
        }
      };
      // Delay slightly to count as a "view"
      const timer = setTimeout(incrementView, 2000);
      return () => clearTimeout(timer);
    }
  }, [post.id, post.mediaType, viewed, post.authorUid]);

  const isVertical = post.mediaType === 'video';

  return (
    <div className={cn("relative group", isLite ? "mb-0 h-screen snap-start" : "mb-4")}>
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn(
          "bg-white/5 border-y sm:border border-white/10 overflow-hidden transition-all hover:border-white/20",
          isLite ? "h-full border-none rounded-none" : "sm:rounded-2xl",
          isVertical && !isLite ? "aspect-[9/16] sm:aspect-auto relative h-[700px] sm:h-[800px]" : "",
          isLite ? "relative h-full w-full max-w-md mx-auto" : ""
        )}
      >
        {/* Media Content */}
        {post.mediaUrl ? (
          <div className={cn(
            "relative w-full bg-black flex items-center justify-center overflow-hidden",
            isVertical ? "h-full" : "aspect-square sm:aspect-auto min-h-[300px]"
          )}>
            {post.mediaType === 'image' && (
              <img 
                src={post.mediaUrl} 
                alt="Post media" 
                className={cn(
                  "w-full h-full object-cover transition-all duration-700",
                  !purchased ? "blur-3xl scale-110" : ""
                )} 
                referrerPolicy="no-referrer" 
              />
            )}
            {post.mediaType === 'video' && (
              <video 
                src={post.mediaUrl} 
                controls={false}
                loop
                muted
                autoPlay
                playsInline
                className={cn(
                  "w-full h-full object-cover transition-all duration-700",
                  !purchased ? "blur-3xl scale-110" : ""
                )}
                onClick={(e) => {
                  if (!purchased) return;
                  const v = e.currentTarget;
                  if (v.paused) v.play();
                  else v.pause();
                }}
              />
            )}
            {post.mediaType === 'audio' && (
              <div className={cn(
                "w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-purple-900/60 to-black p-12 transition-all duration-700",
                !purchased ? "blur-xl" : ""
              )}>
                <div className="relative">
                  <Disc className="w-24 h-24 text-purple-500 animate-spin-slow" />
                  <Music className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white w-8 h-8" />
                </div>
                <audio controls className="w-full max-w-xs mt-8">
                  <source src={post.mediaUrl} />
                </audio>
              </div>
            )}

            {!purchased && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/40 backdrop-blur-sm p-6 text-center">
                <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mb-4 border border-white/20">
                  <Lock className="w-8 h-8 text-white" />
                </div>
                <h4 className="text-xl font-black text-white mb-2 uppercase tracking-tighter">Conteúdo Exclusivo</h4>
                <p className="text-gray-300 text-sm mb-6 max-w-[240px]">Este conteúdo é pago. Apoia o artista para desbloqueares o acesso.</p>
                <button 
                  onClick={handlePurchase}
                  disabled={buying}
                  className="bg-white text-black px-8 py-3 rounded-full font-black text-sm uppercase tracking-widest hover:bg-purple-500 hover:text-white transition-all shadow-xl flex items-center gap-2 active:scale-95 disabled:opacity-50"
                >
                  {buying ? (
                    <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <ShoppingBag className="w-4 h-4" />
                  )}
                  Comprar por {post.price} AOA
                </button>
              </div>
            )}

            {/* TikTok Style Overlay for Videos */}
            {isVertical && (
              <>
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/20 pointer-events-none" />
                
                {/* Right Side Actions */}
                <div className="absolute right-4 bottom-24 flex flex-col items-center gap-6 z-20">
                  <div className="flex flex-col items-center gap-1">
                    <button 
                      onClick={handleLike}
                      className={cn(
                        "w-12 h-12 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center transition-all active:scale-125",
                        liked ? "text-pink-500" : "text-white hover:text-pink-500"
                      )}
                    >
                      <Heart className={cn("w-7 h-7", liked ? "fill-current" : "")} />
                    </button>
                    <span className="text-white text-xs font-bold drop-shadow-md">{post.likesCount + (liked ? 1 : 0)}</span>
                  </div>

                  <div className="flex flex-col items-center gap-1">
                    <button className="w-12 h-12 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white hover:text-blue-400 transition-colors">
                      <MessageCircle className="w-7 h-7" />
                    </button>
                    <span className="text-white text-xs font-bold drop-shadow-md">{post.commentsCount}</span>
                  </div>

                  <div className="flex flex-col items-center gap-1">
                    <button 
                      onClick={handleShare}
                      className="w-12 h-12 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white hover:text-purple-400 transition-colors"
                    >
                      <Share2 className="w-7 h-7" />
                    </button>
                  </div>

                  <div className="flex flex-col items-center gap-1">
                    <div className="w-12 h-12 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white/60">
                      <Eye className="w-6 h-6" />
                    </div>
                    <span className="text-white text-xs font-bold drop-shadow-md">{post.viewsCount || 0}</span>
                  </div>

                  {auth.currentUser?.uid === post.authorUid && !post.isSponsored && (
                    <div className="flex flex-col items-center gap-1">
                      <button 
                        onClick={() => setShowSponsorModal(true)}
                        className="w-12 h-12 rounded-full bg-purple-600 flex items-center justify-center text-white hover:bg-purple-700 transition-all shadow-lg shadow-purple-500/40"
                      >
                        <TrendingUp className="w-6 h-6" />
                      </button>
                      <span className="text-white text-[10px] font-bold drop-shadow-md uppercase tracking-tighter">Promover</span>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        ) : null}

        <AnimatePresence>
          {showSponsorModal && (
            <SponsorshipModal post={post} onClose={() => setShowSponsorModal(false)} />
          )}
        </AnimatePresence>

        {/* Content & Artist Info */}
        <div className={cn(
          "p-4",
          isVertical ? "absolute bottom-0 left-0 right-16 z-10" : "relative"
        )}>
          <div className="flex items-start gap-3 mb-3">
            <Link to={`/profile/${post.authorUid}`} className="w-12 h-12 rounded-full overflow-hidden border-2 border-purple-500 flex-shrink-0 shadow-lg">
              <img src={post.authorPhoto} alt={post.authorName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            </Link>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <Link to={`/profile/${post.authorUid}`} className="font-black text-white hover:underline truncate text-lg drop-shadow-md">
                  @{post.authorName.toLowerCase().replace(/\s+/g, '')}
                </Link>
                <span className="text-xs text-gray-400 drop-shadow-md">
                  {post.createdAt?.seconds ? formatDistanceToNow(new Date(post.createdAt.seconds * 1000), { addSuffix: true, locale: ptBR }) : 'agora'}
                </span>
                {auth.currentUser?.uid === post.authorUid && (
                  <button 
                    onClick={handleDelete}
                    className="p-1.5 text-gray-400 hover:text-red-500 transition-colors rounded-lg hover:bg-red-500/10 ml-2"
                    title="Eliminar Publicação"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                {post.price && post.price > 0 && (
                  <div className="ml-auto flex items-center gap-1 bg-yellow-500/20 text-yellow-500 px-2 py-0.5 rounded-full border border-yellow-500/30">
                    <ShoppingBag className="w-3 h-3" />
                    <span className="text-[10px] font-black uppercase tracking-tighter">{post.price} AOA</span>
                  </div>
                )}
                {post.isSponsored && (
                  <div className="ml-2 flex items-center gap-1 bg-purple-500/20 text-purple-500 px-2 py-0.5 rounded-full border border-purple-500/30">
                    <TrendingUp className="w-3 h-3" />
                    <span className="text-[10px] font-black uppercase tracking-tighter">Patrocinado</span>
                  </div>
                )}
              </div>
              <p className={cn(
                "text-sm mt-1 whitespace-pre-wrap line-clamp-3",
                isVertical ? "text-white font-medium drop-shadow-md" : "text-gray-300"
              )}>
                {post.content}
              </p>
            </div>
          </div>

          {!isVertical && (
            <div className="flex items-center gap-6 pt-3 border-t border-white/5">
              <button 
                onClick={handleLike}
                className={cn(
                  "flex items-center gap-2 transition-all active:scale-125",
                  liked ? "text-pink-500" : "text-white/80 hover:text-pink-500"
                )}
              >
                <Heart className={cn("w-6 h-6", liked ? "fill-current" : "")} />
                <span className="text-sm font-bold">{post.likesCount + (liked ? 1 : 0)}</span>
              </button>
              <button className="flex items-center gap-2 text-white/80 hover:text-blue-500 transition-colors">
                <MessageCircle className="w-6 h-6" />
                <span className="text-sm font-bold">{post.commentsCount}</span>
              </button>
              <button 
                onClick={handleShare}
                className="flex items-center gap-2 text-white/80 hover:text-purple-400 transition-colors"
              >
                <Share2 className="w-6 h-6" />
              </button>
              <div className="flex items-center gap-2 text-white/40 ml-auto">
                <Eye className="w-4 h-4" />
                <span className="text-xs font-bold">{post.viewsCount || 0}</span>
              </div>
              {auth.currentUser?.uid === post.authorUid && !post.isSponsored && (
                <button 
                  onClick={() => setShowSponsorModal(true)}
                  className="ml-4 flex items-center gap-2 bg-purple-600/20 text-purple-400 px-3 py-1.5 rounded-full border border-purple-500/30 hover:bg-purple-600 hover:text-white transition-all text-xs font-bold"
                >
                  <TrendingUp className="w-4 h-4" />
                  Patrocinar
                </button>
              )}
            </div>
          )}
        </div>
      </motion.div>

      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ opacity: 0, y: 10, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 10, x: '-50%' }}
            className="fixed bottom-24 left-1/2 z-[100] bg-purple-600 text-white px-6 py-3 rounded-full text-sm font-bold shadow-2xl shadow-purple-500/40 flex items-center gap-2"
          >
            <Share2 className="w-4 h-4" />
            Link copiado!
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const CreatePostModal: React.FC<{ user: FirebaseUser, profile: UserProfile | null, isOpen: boolean, onClose: () => void }> = ({ user, profile, isOpen, onClose }) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-xl bg-black border border-white/10 rounded-3xl overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between p-4 border-b border-white/10">
              <h3 className="text-xl font-black text-white uppercase tracking-tighter">Nova Publicação</h3>
              <button onClick={onClose} className="p-2 text-gray-400 hover:text-white transition-colors">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto max-h-[80vh]">
              <CreatePost user={user} profile={profile} onComplete={onClose} />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

const CreatePost: React.FC<{ user: FirebaseUser, profile: UserProfile | null, onComplete?: () => void }> = ({ user, profile, onComplete }) => {
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<'image' | 'video' | 'audio' | 'none'>('none');
  const [price, setPrice] = useState<string>('0');
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    const type = selectedFile.type.split('/')[0];
    if (['image', 'video', 'audio'].includes(type)) {
      setFile(selectedFile);
      setMediaType(type as any);
      setPreviewUrl(URL.createObjectURL(selectedFile));
    } else {
      alert('Tipo de ficheiro não suportado. Por favor, escolhe uma imagem, vídeo ou áudio.');
    }
  };

  const removeMedia = () => {
    setFile(null);
    setPreviewUrl(null);
    setMediaType('none');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !file) return;

    setLoading(true);
    let mediaUrl = '';

    try {
      if (file) {
        const storageRef = ref(storage, `posts/${user.uid}/${Date.now()}_${file.name}`);
        const uploadResult = await uploadBytes(storageRef, file);
        mediaUrl = await getDownloadURL(uploadResult.ref);
      }

      await addDoc(collection(db, 'posts'), {
        authorUid: user.uid,
        authorName: profile?.displayName || user.displayName || 'Anônimo',
        authorPhoto: user.photoURL || '',
        content: content.trim(),
        mediaUrl,
        mediaType,
        likesCount: 0,
        commentsCount: 0,
        viewsCount: 0,
        price: parseFloat(price) || 0,
        createdAt: serverTimestamp()
      });

      setContent('');
      setPrice('0');
      removeMedia();
      if (onComplete) onComplete();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'posts');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white/5 border-y sm:border border-white/10 sm:rounded-2xl p-4 mb-6">
      <form onSubmit={handleSubmit}>
        <div className="flex gap-3">
          <div className="w-10 h-10 rounded-full overflow-hidden border border-white/10 flex-shrink-0">
            <img src={user.photoURL || ''} alt={user.displayName || ''} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          </div>
          <div className="flex-1">
            <textarea 
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="O que está a acontecer no mundo das artes?"
              className="w-full bg-transparent border-none focus:ring-0 text-white placeholder-gray-500 resize-none py-2 min-h-[80px]"
            />

            {previewUrl && (
              <div className="relative mt-2 rounded-xl overflow-hidden border border-white/10 bg-black aspect-video flex items-center justify-center">
                <button 
                  type="button"
                  onClick={removeMedia}
                  className="absolute top-2 right-2 p-1.5 bg-black/60 hover:bg-red-500 text-white rounded-full z-10 transition-colors"
                >
                  <PlusCircle className="w-5 h-5 rotate-45" />
                </button>
                
                {mediaType === 'image' && (
                  <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                )}
                {mediaType === 'video' && (
                  <video src={previewUrl} controls className="w-full h-full" />
                )}
                {mediaType === 'audio' && (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-purple-900/40 to-black p-8">
                    <Disc className="w-16 h-16 text-purple-500 animate-spin-slow mb-4" />
                    <audio src={previewUrl} controls className="w-full max-w-xs" />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <input 
          type="file" 
          ref={fileInputRef}
          onChange={handleFileChange}
          accept="image/*,video/*,audio/*"
          className="hidden"
        />

        <div className="flex items-center justify-between mt-4 pt-4 border-t border-white/5">
          <div className="flex items-center gap-4 flex-1">
            <div className="flex gap-2">
              <button 
                type="button" 
                onClick={() => fileInputRef.current?.click()}
                className="p-2 text-purple-400 hover:bg-purple-500/10 rounded-full transition-colors"
                title="Adicionar Mídia"
              >
                <PlusCircle className="w-6 h-6" />
              </button>
              <button 
                type="button" 
                onClick={() => {
                  if (fileInputRef.current) {
                    fileInputRef.current.accept = "audio/*";
                    fileInputRef.current.click();
                  }
                }}
                className="p-2 text-purple-400 hover:bg-purple-500/10 rounded-full transition-colors"
                title="Adicionar Música"
              >
                <Music className="w-5 h-5" />
              </button>
              <button 
                type="button" 
                onClick={() => {
                  if (fileInputRef.current) {
                    fileInputRef.current.accept = "video/*";
                    fileInputRef.current.click();
                  }
                }}
                className="p-2 text-purple-400 hover:bg-purple-500/10 rounded-full transition-colors"
                title="Adicionar Vídeo"
              >
                <Video className="w-5 h-5" />
              </button>
            </div>
            
            <div className="relative flex-1 max-w-[120px]">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-[10px] font-bold">AOA</span>
              <input 
                type="number" 
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Preço"
                className="w-full bg-white/5 border border-white/10 rounded-full py-1.5 pl-10 pr-4 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all text-white"
              />
            </div>
          </div>
          <button 
            disabled={(!content.trim() && !file) || loading}
            className="bg-purple-600 text-white px-6 py-2 rounded-full font-bold hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-purple-500/20"
          >
            {loading ? 'A publicar...' : 'Publicar'}
          </button>
        </div>
      </form>
    </div>
  );
};

const Feed: React.FC<{ user: FirebaseUser | null, profile: UserProfile | null, isLite?: boolean }> = ({ user, profile, isLite }) => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(50));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const postsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Post[];
      
      // Sort: Sponsored first, then by date
      const sortedPosts = [...postsData].sort((a, b) => {
        if (a.isSponsored && !b.isSponsored) return -1;
        if (!a.isSponsored && b.isSponsored) return 1;
        return 0;
      });

      // If Lite Mode, prioritize videos or only show videos
      const finalPosts = isLite ? sortedPosts.filter(p => p.mediaType === 'video') : sortedPosts;

      setPosts(finalPosts);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'posts');
    });

    return () => unsubscribe();
  }, [isLite]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div className="w-12 h-12 border-4 border-purple-500/20 border-t-purple-500 rounded-full animate-spin"></div>
        <p className="text-gray-500 font-medium">A carregar o feed...</p>
      </div>
    );
  }

  return (
    <div className={cn(
      "w-full md:max-w-2xl md:mx-auto",
      isLite ? "h-[calc(100vh-64px)] overflow-y-scroll snap-y snap-mandatory scrollbar-hide" : ""
    )}>
      {!isLite && user && <StoryBar user={user} profile={profile} />}
      {!isLite && user && <FriendRequests user={user} />}
      
      {posts.length === 0 ? (
        <div className="text-center py-20">
          <TrendingUp className="w-16 h-16 text-gray-700 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-gray-400">Ainda não há publicações</h3>
          <p className="text-gray-600">Sê o primeiro a partilhar o teu talento!</p>
        </div>
      ) : (
        posts.map(post => <PostCard key={post.id} post={post} isLite={isLite} />)
      )}
    </div>
  );
};

const MonetizationTab: React.FC<{ profile: UserProfile }> = ({ profile }) => {
  const goals = {
    followers: 15000,
    views: 100000,
    age: 17,
    continent: 'Africa'
  };

  const progress = {
    followers: (profile.followersCount || 0) / goals.followers * 100,
    views: (profile.totalViews || 0) / goals.views * 100,
    age: (profile.age || 0) >= goals.age ? 100 : 0,
    continent: profile.continent === goals.continent ? 100 : 0
  };

  const isEligible = (profile.followersCount || 0) >= goals.followers && 
                    (profile.totalViews || 0) >= goals.views && 
                    (profile.age || 0) >= goals.age && 
                    profile.continent === goals.continent;

  return (
    <div className="space-y-8">
      <div className="bg-gradient-to-br from-purple-900/40 to-indigo-900/40 border border-purple-500/20 rounded-3xl p-8 text-center">
        <TrendingUp className="w-16 h-16 text-purple-500 mx-auto mb-4" />
        <h3 className="text-2xl font-black text-white uppercase tracking-tighter mb-2">Programa de Monetização</h3>
        <p className="text-gray-400 text-sm max-w-md mx-auto">
          Alcança as metas para começares a ganhar dinheiro com o teu conteúdo na NAS REDES.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-gray-400 text-xs font-bold uppercase tracking-widest">Seguidores</span>
            <span className="text-white font-black">{profile.followersCount || 0} / {goals.followers}</span>
          </div>
          <div className="h-2 bg-white/5 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(progress.followers, 100)}%` }}
              className="h-full bg-purple-500"
            />
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-gray-400 text-xs font-bold uppercase tracking-widest">Visualizações</span>
            <span className="text-white font-black">{profile.totalViews || 0} / {goals.views}</span>
          </div>
          <div className="h-2 bg-white/5 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(progress.views, 100)}%` }}
              className="h-full bg-blue-500"
            />
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-gray-400 text-xs font-bold uppercase tracking-widest">Idade (17+)</span>
            <span className="text-white font-black">{profile.age || 0} anos</span>
          </div>
          <div className="h-2 bg-white/5 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${progress.age}%` }}
              className={cn("h-full", progress.age === 100 ? "bg-green-500" : "bg-red-500")}
            />
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-gray-400 text-xs font-bold uppercase tracking-widest">Localização</span>
            <span className="text-white font-black">{profile.continent || 'Não definido'}</span>
          </div>
          <div className="h-2 bg-white/5 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${progress.continent}%` }}
              className={cn("h-full", progress.continent === 100 ? "bg-green-500" : "bg-red-500")}
            />
          </div>
        </div>
      </div>

      <div className="bg-white/5 border border-white/10 rounded-3xl p-8 text-center">
        {isEligible ? (
          <>
            <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-green-500/30">
              <Check className="w-8 h-8 text-green-500" />
            </div>
            <h4 className="text-xl font-black text-white mb-2">Parabéns! Estás elegível.</h4>
            <p className="text-gray-400 text-sm mb-6">Podes agora ativar a monetização no teu perfil.</p>
            <button className="bg-green-600 hover:bg-green-700 text-white px-8 py-3 rounded-2xl font-black uppercase tracking-widest transition-all shadow-lg shadow-green-500/20">
              Ativar Monetização
            </button>
          </>
        ) : (
          <>
            <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4 border border-white/10">
              <Lock className="w-8 h-8 text-gray-500" />
            </div>
            <h4 className="text-xl font-black text-white mb-2">Ainda não estás elegível</h4>
            <p className="text-gray-400 text-sm">Continua a criar conteúdo de qualidade para alcançares as metas.</p>
          </>
        )}
      </div>
    </div>
  );
};

const ProfilePage: React.FC<{ currentUser: FirebaseUser, currentProfile: UserProfile | null }> = ({ currentUser, currentProfile }) => {
  const { id } = useParams<{ id: string }>();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [friendRequestStatus, setFriendRequestStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [followLoading, setFollowLoading] = useState(false);
  const [requestLoading, setRequestLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'posts' | 'monetization' | 'stats'>('posts');
  const navigate = useNavigate();

  useEffect(() => {
    if (!id) return;

    const fetchProfile = async () => {
      setLoading(true);
      try {
        const userDoc = await getDoc(doc(db, 'users', id));
        if (userDoc.exists()) {
          setProfile(userDoc.data() as UserProfile);
        }

        // Check if following
        if (currentUser.uid !== id) {
          const followDoc = await getDoc(doc(db, 'follows', `${currentUser.uid}_${id}`));
          setIsFollowing(followDoc.exists());

          // Check friend request status
          const q = query(
            collection(db, 'friendRequests'),
            where('fromUid', 'in', [currentUser.uid, id]),
            where('toUid', 'in', [currentUser.uid, id])
          );
          const requestSnap = await getDocs(q);
          if (!requestSnap.empty) {
            setFriendRequestStatus(requestSnap.docs[0].data().status);
          } else {
            setFriendRequestStatus(null);
          }
        }

        // Fetch user posts
        const qPosts = query(collection(db, 'posts'), where('authorUid', '==', id), orderBy('createdAt', 'desc'));
        const unsubscribe = onSnapshot(qPosts, (snapshot) => {
          const postsData = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as Post[];
          setPosts(postsData);
        });

        setLoading(false);
        return unsubscribe;
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `users/${id}`);
        setLoading(false);
      }
    };

    const unsubPromise = fetchProfile();
    return () => {
      unsubPromise.then(unsub => unsub?.());
    };
  }, [id, currentUser.uid]);

  const handleFollow = async () => {
    if (!id || !profile || followLoading) return;
    setFollowLoading(true);

    const followId = `${currentUser.uid}_${id}`;
    const batch = writeBatch(db);

    try {
      if (isFollowing) {
        batch.delete(doc(db, 'follows', followId));
        batch.update(doc(db, 'users', currentUser.uid), { followingCount: increment(-1) });
        batch.update(doc(db, 'users', id), { followersCount: increment(-1) });
        await batch.commit();
        setIsFollowing(false);
        setProfile(prev => prev ? { ...prev, followersCount: prev.followersCount - 1 } : null);
      } else {
        batch.set(doc(db, 'follows', followId), {
          followerUid: currentUser.uid,
          followingUid: id,
          createdAt: serverTimestamp()
        });
        batch.update(doc(db, 'users', currentUser.uid), { followingCount: increment(1) });
        batch.update(doc(db, 'users', id), { followersCount: increment(1) });
        await batch.commit();
        setIsFollowing(true);
        setProfile(prev => prev ? { ...prev, followersCount: prev.followersCount + 1 } : null);
        
        // Notify
        await createNotification(
          id,
          currentUser.uid,
          currentProfile?.displayName || currentUser.displayName || 'Utilizador',
          currentUser.photoURL || '',
          'follow'
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'follows');
    } finally {
      setFollowLoading(false);
    }
  };

  const handleFriendRequest = async () => {
    if (!id || !profile || requestLoading) return;
    setRequestLoading(true);

    try {
      if (!friendRequestStatus) {
        await addDoc(collection(db, 'friendRequests'), {
          fromUid: currentUser.uid,
          fromName: currentProfile?.displayName || currentUser.displayName,
          fromPhoto: currentUser.photoURL,
          toUid: id,
          status: 'pending',
          createdAt: serverTimestamp()
        });
        setFriendRequestStatus('pending');
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'friendRequests');
    } finally {
      setRequestLoading(false);
    }
  };

  const startChat = async () => {
    if (!id || !profile) return;
    const chatId = currentUser.uid < id ? `${currentUser.uid}_${id}` : `${id}_${currentUser.uid}`;
    const chatRef = doc(db, 'conversations', chatId);
    const chatSnap = await getDoc(chatRef);

    if (!chatSnap.exists()) {
      await setDoc(chatRef, {
        participants: [currentUser.uid, id],
        updatedAt: serverTimestamp()
      });
    }
    navigate(`/messages/${chatId}`);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="w-12 h-12 border-4 border-purple-500/20 border-t-purple-500 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!profile) {
    return <div className="text-center py-20 text-gray-500 font-bold">Usuário não encontrado</div>;
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="bg-white/5 border-y sm:border border-white/10 sm:rounded-3xl overflow-hidden mb-8">
        <div className="h-48 bg-gradient-to-r from-purple-900 to-indigo-900 relative">
          <div className="absolute -bottom-16 left-8">
            <div className="w-32 h-32 rounded-3xl overflow-hidden border-4 border-black shadow-2xl">
              <img src={profile.photoURL} alt={profile.displayName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            </div>
          </div>
        </div>
        
        <div className="pt-20 pb-8 px-4 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h1 className="text-4xl font-black text-white tracking-tight">{profile.displayName}</h1>
              <div className="flex items-center gap-3 mt-2">
                <span className="bg-purple-500/20 text-purple-400 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
                  {profile.role === 'artist' ? 'Artista' : profile.role === 'fan' ? 'Fã' : 'Produtor'}
                </span>
                <span className="text-gray-500 text-sm">{profile.category}</span>
              </div>
              <p className="text-gray-400 mt-4 max-w-xl leading-relaxed">
                {profile.bio || 'Sem biografia disponível.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {currentUser.uid !== id ? (
                <>
                  <button 
                    onClick={handleFollow}
                    disabled={followLoading}
                    className={`px-6 py-3 rounded-2xl font-bold transition-all ${
                      isFollowing 
                        ? 'bg-white/10 border border-white/20 text-white hover:bg-white/20' 
                        : 'bg-white text-black hover:bg-gray-200 shadow-xl shadow-white/10'
                    }`}
                  >
                    {followLoading ? '...' : isFollowing ? 'A seguir' : 'Seguir'}
                  </button>
                  <button 
                    onClick={handleFriendRequest}
                    disabled={requestLoading || friendRequestStatus === 'pending' || friendRequestStatus === 'accepted'}
                    className="px-6 py-3 bg-purple-600/20 border border-purple-500/30 text-purple-400 rounded-2xl font-bold hover:bg-purple-600/30 transition-all disabled:opacity-50"
                  >
                    {requestLoading ? '...' : friendRequestStatus === 'pending' ? 'Pedido Enviado' : friendRequestStatus === 'accepted' ? 'Amigos' : 'Adicionar Amigo'}
                  </button>
                  {friendRequestStatus === 'accepted' && (
                    <button 
                      onClick={startChat}
                      className="p-3 bg-white/5 border border-white/10 rounded-2xl text-white hover:bg-white/10 transition-all"
                    >
                      <MessageSquareText className="w-6 h-6" />
                    </button>
                  )}
                </>
              ) : (
                <button className="px-8 py-3 bg-white/10 border border-white/20 text-white rounded-2xl font-bold hover:bg-white/20 transition-all">
                  Editar Perfil
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-8 mt-8 pt-8 border-t border-white/5">
            <div className="text-center md:text-left">
              <span className="block text-2xl font-black text-white">{profile.followersCount || 0}</span>
              <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">Seguidores</span>
            </div>
            <div className="text-center md:text-left">
              <span className="block text-2xl font-black text-white">{profile.followingCount || 0}</span>
              <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">A seguir</span>
            </div>
            <div className="text-center md:text-left">
              <span className="block text-2xl font-black text-white">{posts.length}</span>
              <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">Publicações</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-8 border-b border-white/5 mb-8">
        <button 
          onClick={() => setActiveTab('posts')}
          className={cn(
            "pb-4 text-sm font-bold transition-all relative",
            activeTab === 'posts' ? "text-white" : "text-gray-500 hover:text-gray-300"
          )}
        >
          Publicações
          {activeTab === 'posts' && <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-purple-500" />}
        </button>
        {profile.role === 'artist' && (
          <button 
            onClick={() => setActiveTab('stats')}
            className={cn(
              "pb-4 text-sm font-bold transition-all relative",
              activeTab === 'stats' ? "text-white" : "text-gray-500 hover:text-gray-300"
            )}
          >
            Estatísticas
            {activeTab === 'stats' && <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-purple-500" />}
          </button>
        )}
        {currentUser.uid === id && (
          <button 
            onClick={() => setActiveTab('monetization')}
            className={cn(
              "pb-4 text-sm font-bold transition-all relative",
              activeTab === 'monetization' ? "text-white" : "text-gray-500 hover:text-gray-300"
            )}
          >
            Monetização
            {activeTab === 'monetization' && <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-purple-500" />}
          </button>
        )}
      </div>

      {/* Content */}
      {activeTab === 'posts' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <div className="space-y-4">
              {posts.length === 0 ? (
                <div className="bg-white/5 border border-white/10 rounded-2xl p-12 text-center">
                  <p className="text-gray-500">Ainda não há publicações.</p>
                </div>
              ) : (
                posts.map(post => <PostCard key={post.id} post={post} />)
              )}
            </div>
          </div>

          <div className="space-y-8">
            <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
              <h3 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-4">Informações</h3>
              <div className="space-y-4">
                <div className="flex items-center gap-3 text-gray-300">
                  <Users className="w-5 h-5 text-purple-500" />
                  <span className="text-sm">{profile.location || 'Angola'}</span>
                </div>
                <div className="flex items-center gap-3 text-gray-300">
                  <Mic2 className="w-5 h-5 text-purple-500" />
                  <span className="text-sm">{profile.category || 'Geral'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'stats' && profile.role === 'artist' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
              <div className="flex items-center gap-3 mb-4">
                <Activity className="w-5 h-5 text-purple-500" />
                <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">Taxa de Engajamento</span>
              </div>
              <p className="text-3xl font-black text-white">
                {posts.length > 0 ? ((posts.reduce((acc, p) => acc + (p.likesCount || 0), 0) / (profile.followersCount || 1)) * 100).toFixed(1) : 0}%
              </p>
              <p className="text-[10px] text-gray-600 mt-2">Média de curtidas por seguidor</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
              <div className="flex items-center gap-3 mb-4">
                <Eye className="w-5 h-5 text-blue-500" />
                <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">Alcance Total</span>
              </div>
              <p className="text-3xl font-black text-white">
                {(profile.totalViews || 0).toLocaleString()}
              </p>
              <p className="text-[10px] text-gray-600 mt-2">Visualizações acumuladas</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
              <div className="flex items-center gap-3 mb-4">
                <PlusCircle className="w-5 h-5 text-green-500" />
                <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">Crescimento</span>
              </div>
              <p className="text-3xl font-black text-white">+12%</p>
              <p className="text-[10px] text-gray-600 mt-2">Últimos 30 dias</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
              <div className="flex items-center gap-3 mb-6">
                <BarChart3 className="w-6 h-6 text-purple-500" />
                <h3 className="text-lg font-bold text-white">Top Conteúdo</h3>
              </div>
              <div className="space-y-4">
                {[...posts].sort((a, b) => (b.likesCount || 0) - (a.likesCount || 0)).slice(0, 3).map((post, idx) => (
                  <div key={post.id} className="flex items-center gap-3 p-3 bg-white/5 rounded-2xl border border-white/5">
                    <div className="w-12 h-12 bg-gray-800 rounded-xl overflow-hidden">
                      {post.mediaUrl ? (
                        post.mediaType === 'video' ? (
                          <video src={post.mediaUrl} className="w-full h-full object-cover" />
                        ) : (
                          <img src={post.mediaUrl} className="w-full h-full object-cover" />
                        )
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-600">
                          <Music className="w-6 h-6" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-white truncate">{post.content || 'Sem legenda'}</p>
                      <p className="text-[10px] text-gray-500 uppercase tracking-widest">{post.likesCount} curtidas • {post.viewsCount || 0} views</p>
                    </div>
                    <div className="text-purple-500 font-black text-lg">#{idx + 1}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
              <div className="flex items-center gap-3 mb-6">
                <PieChart className="w-6 h-6 text-purple-500" />
                <h3 className="text-lg font-bold text-white">Demografia do Público</h3>
              </div>
              <div className="space-y-6">
                <div>
                  <div className="flex justify-between text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
                    <span>Angola</span>
                    <span>65%</span>
                  </div>
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-purple-500 w-[65%]" />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
                    <span>Nigéria</span>
                    <span>15%</span>
                  </div>
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500 w-[15%]" />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
                    <span>África do Sul</span>
                    <span>10%</span>
                  </div>
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-green-500 w-[10%]" />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
                    <span>Outros</span>
                    <span>10%</span>
                  </div>
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-gray-500 w-[10%]" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'monetization' && currentUser.uid === id && (
        <MonetizationTab profile={profile} />
      )}
    </div>
  );
};

const SettingsPage: React.FC<{ user: FirebaseUser, profile: UserProfile | null }> = ({ user, profile }) => {
  const [language, setLanguage] = useState(profile?.language || 'pt');
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [idFile, setIdFile] = useState<File | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const languages = [
    { id: 'pt', name: 'Português', flag: '🇦🇴' },
    { id: 'en', name: 'English', flag: '🇺🇸' },
    { id: 'umb', name: 'Umbundu', flag: '🇦🇴' },
    { id: 'kimb', name: 'Kimbundu', flag: '🇦🇴' },
    { id: 'kik', name: 'Kikongo', flag: '🇦🇴' },
    { id: 'cuan', name: 'Cuanhama', flag: '🇦🇴' },
  ];

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        language
      });
      alert('Definições guardadas com sucesso!');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyAge = async () => {
    if (!idFile) return;
    setVerifying(true);
    try {
      const storageRef = ref(storage, `verifications/${user.uid}/${Date.now()}_${idFile.name}`);
      const uploadResult = await uploadBytes(storageRef, idFile);
      const idDocumentUrl = await getDownloadURL(uploadResult.ref);

      await updateDoc(doc(db, 'users', user.uid), {
        ageVerificationStatus: 'pending',
        idDocumentUrl
      });
      alert('Documento enviado com sucesso! A tua verificação está em processamento.');
    } catch (error) {
      console.error("Error uploading verification document:", error);
    } finally {
      setVerifying(false);
      setIdFile(null);
    }
  };

  // Auto-enable monetization if verified and criteria met
  useEffect(() => {
    if (profile && profile.ageVerificationStatus === 'verified' && !profile.isMonetizationEnabled) {
      const goals = {
        followers: 15000,
        views: 100000,
        age: 17,
        continent: 'Africa'
      };

      const isEligible = (profile.followersCount || 0) >= goals.followers && 
                        (profile.totalViews || 0) >= goals.views && 
                        (profile.age || 0) >= goals.age && 
                        profile.continent === goals.continent;

      if (isEligible) {
        updateDoc(doc(db, 'users', user.uid), {
          isMonetizationEnabled: true
        }).catch(console.error);
      }
    }
  }, [profile, user.uid]);

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-white tracking-tight">Definições</h1>
        <p className="text-gray-500">Gere as tuas preferências e conta.</p>
      </div>

      <div className="space-y-6">
        {/* Age Verification Section */}
        <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <ShieldCheck className="w-6 h-6 text-purple-500" />
            <h2 className="text-xl font-bold text-white">Verificação de Identidade</h2>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5">
              <div>
                <p className="text-sm font-bold text-white">Estado da Verificação</p>
                <p className={cn(
                  "text-xs font-bold uppercase tracking-widest",
                  profile?.ageVerificationStatus === 'verified' ? "text-green-500" :
                  profile?.ageVerificationStatus === 'pending' ? "text-yellow-500" :
                  profile?.ageVerificationStatus === 'rejected' ? "text-red-500" : "text-gray-500"
                )}>
                  {profile?.ageVerificationStatus === 'verified' ? 'Verificado' :
                   profile?.ageVerificationStatus === 'pending' ? 'Pendente' :
                   profile?.ageVerificationStatus === 'rejected' ? 'Rejeitado' : 'Não Verificado'}
                </p>
              </div>
              {profile?.ageVerificationStatus === 'verified' && (
                <Check className="w-6 h-6 text-green-500" />
              )}
            </div>

            {profile?.ageVerificationStatus !== 'verified' && profile?.ageVerificationStatus !== 'pending' && (
              <div className="space-y-4">
                <p className="text-sm text-gray-400">
                  Para monetizar o teu conteúdo, precisas de verificar a tua idade enviando uma foto do teu BI ou Cédula de Nascimento.
                </p>
                <input 
                  type="file" 
                  ref={fileInputRef}
                  onChange={(e) => setIdFile(e.target.files?.[0] || null)}
                  className="hidden"
                  accept="image/*,.pdf"
                />
                <div className="flex gap-3">
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-2 bg-white/5 border border-white/10 py-3 rounded-xl text-sm font-bold text-white hover:bg-white/10 transition-all"
                  >
                    <FileText className="w-4 h-4" />
                    {idFile ? idFile.name : 'Selecionar Documento'}
                  </button>
                  <button 
                    onClick={handleVerifyAge}
                    disabled={!idFile || verifying}
                    className="flex-1 bg-purple-600 text-white py-3 rounded-xl text-sm font-bold hover:bg-purple-700 transition-all disabled:opacity-50"
                  >
                    {verifying ? 'A enviar...' : 'Enviar para Verificação'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <Globe className="w-6 h-6 text-purple-500" />
            <h2 className="text-xl font-bold text-white">Idioma</h2>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {languages.map((lang) => (
              <button
                key={lang.id}
                onClick={() => setLanguage(lang.id as any)}
                className={cn(
                  "flex items-center justify-between px-4 py-3 rounded-2xl border transition-all",
                  language === lang.id 
                    ? "bg-purple-600 border-purple-500 text-white shadow-lg shadow-purple-500/20" 
                    : "bg-white/5 border-white/10 text-gray-400 hover:border-white/30"
                )}
              >
                <span className="font-bold">{lang.name}</span>
                <span className="text-xl">{lang.flag}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <UserCircle className="w-6 h-6 text-purple-500" />
            <h2 className="text-xl font-bold text-white">Conta</h2>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5">
              <div>
                <p className="text-sm font-bold text-white">Email</p>
                <p className="text-xs text-gray-500">{user.email}</p>
              </div>
              <span className="text-xs font-bold text-green-500 uppercase tracking-widest">Verificado</span>
            </div>
            <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5">
              <div>
                <p className="text-sm font-bold text-white">ID de Utilizador</p>
                <p className="text-xs text-gray-500 font-mono">{user.uid}</p>
              </div>
            </div>
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full bg-white text-black py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-gray-200 transition-all disabled:opacity-50 shadow-xl shadow-white/10"
        >
          {saving ? 'A guardar...' : 'Guardar Alterações'}
        </button>
      </div>
    </div>
  );
};

const CommunityPage: React.FC<{ user: FirebaseUser }> = ({ user }) => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'users'), limit(50));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setUsers(snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile)));
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const filteredUsers = users.filter(u => 
    u.uid !== user.uid && 
    (u.displayName.toLowerCase().includes(searchTerm.toLowerCase()) || 
     u.category.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
        <div>
          <h1 className="text-3xl font-black text-white tracking-tight">Comunidade</h1>
          <p className="text-gray-500">Descobre novos artistas e faz conexões.</p>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
          <input
            type="text"
            placeholder="Procurar artistas ou categorias..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-2xl pl-12 pr-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-12 h-12 border-4 border-purple-500/20 border-t-purple-500 rounded-full animate-spin"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filteredUsers.map(u => (
            <Link 
              key={u.uid} 
              to={`/profile/${u.uid}`}
              className="bg-white/5 border border-white/10 rounded-3xl p-4 flex items-center gap-4 hover:bg-white/10 hover:border-purple-500/30 transition-all group"
            >
              <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-purple-500/20 group-hover:border-purple-500/50 transition-all">
                <img src={u.photoURL} alt={u.displayName} className="w-full h-full object-cover" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-white truncate">{u.displayName}</h3>
                <p className="text-xs text-purple-400 font-bold uppercase tracking-wider">{u.role}</p>
                <p className="text-xs text-gray-500 truncate">{u.category}</p>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-600 group-hover:text-purple-500 transition-all" />
            </Link>
          ))}
          {filteredUsers.length === 0 && (
            <div className="col-span-full text-center py-20 bg-white/5 border border-white/10 rounded-3xl">
              <p className="text-gray-500">Nenhum artista encontrado.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const MessagesPage: React.FC<{ user: FirebaseUser }> = ({ user }) => {
  const [conversations, setConversations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { chatId } = useParams<{ chatId: string }>();
  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const q = query(
      collection(db, 'conversations'),
      where('participants', 'array-contains', user.uid),
      orderBy('updatedAt', 'desc')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setConversations(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    });
    return () => unsubscribe();
  }, [user.uid]);

  useEffect(() => {
    if (!chatId) return;
    const q = query(
      collection(db, `conversations/${chatId}/messages`),
      orderBy('createdAt', 'asc'),
      limit(50)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsubscribe();
  }, [chatId]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !chatId) return;

    try {
      const text = inputText.trim();
      setInputText('');
      await addDoc(collection(db, `conversations/${chatId}/messages`), {
        senderUid: user.uid,
        text,
        createdAt: serverTimestamp()
      });
      await updateDoc(doc(db, 'conversations', chatId), {
        lastMessage: text,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'messages');
    }
  };

  return (
    <div className="max-w-6xl mx-auto h-[calc(100vh-120px)] flex bg-white/5 border border-white/10 rounded-3xl overflow-hidden">
      {/* Conversations List */}
      <div className={cn(
        "w-full md:w-80 border-r border-white/10 flex flex-col",
        chatId ? "hidden md:flex" : "flex"
      )}>
        <div className="p-6 border-b border-white/10">
          <h2 className="text-xl font-bold text-white">Conversas</h2>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.map(conv => (
            <button
              key={conv.id}
              onClick={() => navigate(`/messages/${conv.id}`)}
              className={cn(
                "w-full p-4 rounded-2xl flex items-center gap-3 transition-all",
                chatId === conv.id ? "bg-purple-600/20 border border-purple-500/30" : "hover:bg-white/5"
              )}
            >
              <div className="w-12 h-12 rounded-full bg-purple-500/20 flex items-center justify-center">
                <UserCircle className="w-8 h-8 text-purple-400" />
              </div>
              <div className="flex-1 text-left min-w-0">
                <p className="font-bold text-white truncate">Conversa</p>
                <p className="text-xs text-gray-500 truncate">{conv.lastMessage || 'Inicia uma conversa'}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Chat Area */}
      <div className={cn(
        "flex-1 flex flex-col",
        !chatId ? "hidden md:flex items-center justify-center text-gray-500" : "flex"
      )}>
        {!chatId ? (
          <div className="text-center">
            <MessageSquareText className="w-16 h-16 mx-auto mb-4 opacity-20" />
            <p>Seleciona uma conversa para começar</p>
          </div>
        ) : (
          <>
            <div className="p-4 border-b border-white/10 flex items-center gap-4">
              <button onClick={() => navigate('/messages')} className="md:hidden p-2 text-gray-400"><X className="w-6 h-6" /></button>
              <h3 className="font-bold text-white">Chat</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {messages.map(msg => (
                <div key={msg.id} className={cn(
                  "flex",
                  msg.senderUid === user.uid ? "justify-end" : "justify-start"
                )}>
                  <div className={cn(
                    "max-w-[70%] p-4 rounded-2xl text-sm",
                    msg.senderUid === user.uid ? "bg-purple-600 text-white rounded-tr-none" : "bg-white/10 text-gray-200 rounded-tl-none"
                  )}>
                    {msg.text}
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={sendMessage} className="p-4 border-t border-white/10 flex gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Escreve uma mensagem..."
                className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
              />
              <button type="submit" className="p-3 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition-all">
                <Send className="w-6 h-6" />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

const FriendRequests: React.FC<{ user: FirebaseUser }> = ({ user }) => {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, 'friendRequests'),
      where('toUid', '==', user.uid),
      where('status', '==', 'pending')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    });
    return () => unsubscribe();
  }, [user.uid]);

  const handleAction = async (requestId: string, fromUid: string, action: 'accepted' | 'declined') => {
    try {
      if (action === 'accepted') {
        const batch = writeBatch(db);
        batch.update(doc(db, 'friendRequests', requestId), { status: 'accepted' });
        // Also create a conversation
        const chatId = user.uid < fromUid ? `${user.uid}_${fromUid}` : `${fromUid}_${user.uid}`;
        batch.set(doc(db, 'conversations', chatId), {
          participants: [user.uid, fromUid],
          updatedAt: serverTimestamp(),
          lastMessage: 'Agora são amigos!'
        });
        await batch.commit();
      } else {
        await deleteDoc(doc(db, 'friendRequests', requestId));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'friendRequests');
    }
  };

  if (loading) return null;
  if (requests.length === 0) return null;

  return (
    <div className="bg-purple-600/10 border border-purple-500/20 rounded-2xl p-4 mb-6">
      <h3 className="text-sm font-bold text-purple-400 uppercase tracking-widest mb-4 flex items-center gap-2">
        <Users className="w-4 h-4" />
        Pedidos de Amizade ({requests.length})
      </h3>
      <div className="space-y-3">
        {requests.map(req => (
          <div key={req.id} className="flex items-center justify-between bg-white/5 p-3 rounded-xl border border-white/5">
            <div className="flex items-center gap-3">
              <img src={req.fromPhoto} className="w-10 h-10 rounded-full object-cover" alt="" />
              <span className="font-bold text-white text-sm">{req.fromName}</span>
            </div>
            <div className="flex gap-2">
              <button onClick={() => handleAction(req.id, req.fromUid, 'accepted')} className="p-2 bg-green-600 text-white rounded-lg hover:bg-green-700"><Check className="w-4 h-4" /></button>
              <button onClick={() => handleAction(req.id, req.fromUid, 'declined')} className="p-2 bg-red-600 text-white rounded-lg hover:bg-red-700"><X className="w-4 h-4" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const AuthScreen = () => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-black relative overflow-hidden">
      {/* Background Glow */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-600/20 rounded-full blur-[120px] animate-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-indigo-600/20 rounded-full blur-[120px] animate-pulse delay-1000"></div>

      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full text-center z-10"
      >
        <div className="w-20 h-20 bg-gradient-to-br from-purple-600 to-indigo-600 rounded-3xl flex items-center justify-center shadow-2xl shadow-purple-500/40 mx-auto mb-8">
          <TrendingUp className="text-white w-12 h-12" />
        </div>
        <h1 className="text-5xl font-black text-white mb-4 tracking-tighter">
          NAS REDES
        </h1>
        <p className="text-gray-400 text-lg mb-12 leading-relaxed">
          A plataforma definitiva para artistas angolanos brilharem. Conecta-te, partilha e monetiza o teu talento.
        </p>

        <div className="space-y-4">
          <button 
            onClick={signInWithGoogle}
            className="w-full bg-white text-black py-4 rounded-2xl font-bold text-lg hover:bg-gray-200 transition-all flex items-center justify-center gap-3 shadow-xl"
          >
            <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="Google" />
            Entrar com Google
          </button>
          <p className="text-xs text-gray-500 mt-6">
            Ao entrar, concordas com os nossos Termos de Serviço e Política de Privacidade.
          </p>
        </div>
      </motion.div>

      <div className="absolute bottom-8 text-gray-600 text-sm font-medium">
        © 2026 NAS REDES • Luanda, Angola
      </div>
    </div>
  );
};

const ProfileSetup = ({ user, onComplete }: { user: FirebaseUser, onComplete: (profile: UserProfile) => void }) => {
  const [role, setRole] = useState<'artist' | 'fan' | 'producer'>('artist');
  const [category, setCategory] = useState('');
  const [age, setAge] = useState<number>(18);
  const [continent, setContinent] = useState('Africa');
  const [loading, setLoading] = useState(false);

  const handleComplete = async () => {
    setLoading(true);
    const newProfile: UserProfile = {
      uid: user.uid,
      displayName: user.displayName || 'Usuário',
      email: user.email || '',
      photoURL: user.photoURL || '',
      role,
      category,
      age,
      continent,
      followersCount: 0,
      followingCount: 0,
      totalViews: 0,
      isMonetizationEnabled: false,
      createdAt: serverTimestamp()
    };

    try {
      await setDoc(doc(db, 'users', user.uid), newProfile);
      onComplete(newProfile);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-black">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white/5 border border-white/10 rounded-3xl p-8"
      >
        <h2 className="text-3xl font-bold text-white mb-2">Bem-vindo!</h2>
        <p className="text-gray-400 mb-8">Vamos configurar o teu perfil para começares a brilhar.</p>

        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-3">Tu és um...</label>
            <div className="grid grid-cols-3 gap-3">
              {(['artist', 'fan', 'producer'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setRole(r)}
                  className={`py-3 rounded-xl text-sm font-bold border transition-all ${
                    role === r 
                      ? 'bg-purple-600 border-purple-500 text-white shadow-lg shadow-purple-500/20' 
                      : 'bg-white/5 border-white/10 text-gray-400 hover:border-white/30'
                  }`}
                >
                  {r === 'artist' ? 'Artista' : r === 'fan' ? 'Fã' : 'Produtor'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Idade</label>
              <input 
                type="number"
                value={age}
                onChange={(e) => setAge(parseInt(e.target.value))}
                className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white focus:ring-2 focus:ring-purple-500/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Continente</label>
              <select 
                value={continent}
                onChange={(e) => setContinent(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white focus:ring-2 focus:ring-purple-500/50 focus:outline-none"
              >
                <option value="Africa">África</option>
                <option value="Europa">Europa</option>
                <option value="America">América</option>
                <option value="Asia">Ásia</option>
                <option value="Oceania">Oceania</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Qual é a tua categoria?</label>
            <select 
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-white focus:ring-2 focus:ring-purple-500/50 focus:outline-none"
            >
              <option value="" disabled>Seleciona uma opção</option>
              <option value="Musica">Música</option>
              <option value="Danca">Dança</option>
              <option value="Producao">Produção</option>
              <option value="Conteudo">Criação de Conteúdo</option>
              <option value="Outro">Outro</option>
            </select>
          </div>

          <button 
            onClick={handleComplete}
            disabled={loading || !category}
            className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white py-4 rounded-xl font-bold text-lg hover:opacity-90 transition-all disabled:opacity-50 shadow-xl shadow-purple-500/20"
          >
            {loading ? 'A guardar...' : 'Começar Agora'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isNewUser, setIsNewUser] = useState(false);
  const [isLite, setIsLite] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const docRef = doc(db, 'users', currentUser.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setProfile(docSnap.data() as UserProfile);
          setIsNewUser(false);
        } else {
          setIsNewUser(true);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-16 h-16 border-4 border-purple-500/20 border-t-purple-500 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) return <AuthScreen />;
  if (isNewUser) return <ProfileSetup user={user} onComplete={(p) => { setProfile(p); setIsNewUser(false); }} />;

  return (
    <Router>
      <div className="min-h-screen bg-black text-white font-sans selection:bg-purple-500/30">
        <Navbar 
          user={user} 
          profile={profile} 
          isLite={isLite} 
          setIsLite={setIsLite} 
          onCreateClick={() => setShowCreateModal(true)} 
        />
        {!isLite && <Sidebar />}

        <main className={cn(
          "pt-20 pb-10 sm:px-4 transition-all duration-500",
          !isLite ? "lg:ml-64" : "max-w-2xl mx-auto"
        )}>
          <Routes>
            <Route path="/" element={<Feed user={user} profile={profile} isLite={isLite} />} />
            <Route path="/profile/:id" element={<ProfilePage currentUser={user} currentProfile={profile} />} />
            <Route path="/community" element={<CommunityPage user={user} />} />
            <Route path="/messages" element={<MessagesPage user={user} />} />
            <Route path="/messages/:chatId" element={<MessagesPage user={user} />} />
            <Route path="/settings" element={<SettingsPage user={user} profile={profile} />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>

        <CreatePostModal 
          user={user} 
          profile={profile} 
          isOpen={showCreateModal} 
          onClose={() => setShowCreateModal(false)} 
        />

        {/* Mobile Nav */}
        <div className="fixed bottom-0 left-0 right-0 h-16 bg-black/80 backdrop-blur-md border-t border-white/10 flex items-center justify-around lg:hidden z-50">
          <Link to="/" className="p-2 text-purple-500"><Home className="w-6 h-6" /></Link>
          <Link to="/messages" className="p-2 text-gray-400"><MessageSquareText className="w-6 h-6" /></Link>
          <button 
            onClick={() => setShowCreateModal(true)}
            className="p-3 bg-purple-600 rounded-full -mt-10 shadow-lg shadow-purple-500/40"
          >
            <ArrowUpCircle className="w-6 h-6 text-white" />
          </button>
          <Link to="/settings" className="p-2 text-gray-400"><Settings className="w-6 h-6" /></Link>
          <Link to={`/profile/${user.uid}`} className="p-2 text-gray-400"><UserCircle className="w-6 h-6" /></Link>
        </div>
      </div>
    </Router>
  );
}
