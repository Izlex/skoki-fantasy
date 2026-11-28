import React, { useState, useEffect } from 'react';
import { Trophy, Users, Shield, FileText, Award, Trash2, Search, UserCheck, Edit3, ChevronDown, ChevronUp, Star, LogIn, LogOut, Sliders, Key, RotateCcw, Send, Save } from 'lucide-react';

// PEŁNA LISTA SKOCZKÓW Z OFICJALNYCH KADR (ZGODNA Z GRAFIKĄ)
const INITIAL_JUMPERS = [
  // Austria
  "Clemens Aigner", "Stephan Embacher", "Lukas Haagen", "Jan Hoerl", "Stefan Kraft", 
  "Maximilian Ortner", "Jonas Schuster", "Julian Smid", "Simon Steinberger", "Daniel Tschofenig",
  // Bułgaria
  "Wladimir Zografski",
  // Czechy
  "Roman Koudelka",
  // Estonia
  "Artti Aigro", "Kaimar Vagul",
  // Finlandia
  "Antti Aalto", "Niko Kytosaho", "Jarkko Maatta", "Eetu Nousiainen", "Vilho Palosaari", "Kasperi Valto",
  // Francja
  "Jules Chervet", "Valentin Foubert", "Enzo Milesi",
  // Japonia
  "Ryoyu Kobayashi", "Tomofumi Naito", "Naoki Nakamura", "Ren Nikaido", "Yuto Nakamura", "Yukiya Sato",
  // Kazachstan
  "Ilia Mizernykh", "Danil Wasiliew",
  // Niemcy
  "Ben Bayer", "Karl Geiger", "Felix Hoffmann", "Pius Paschke", "Philipp Raimund", 
  "Luca Roth", "Constantin Schmid", "Max Unglaube", "Andreas Wellinger",
  // Norwegia
  "Johann Andre Forfang", "Halvor Egner Granerud", "Bendik Jakobsen Heggli", "Isak Andreas Langmo", 
  "Marius Lindvik", "Benjamin Oestvold", "Robin Pedersen", "Kristoffer Eriksen Sundal",
  // Polska
  "Klemens Joniak", "Maciej Kot", "Dawid Kubacki", "Kacper Tomasiak", "Paweł Wąsek", 
  "Jakub Wolny", "Aleksander Zniszczoł", "Piotr Żyła",
  // Słowacja
  "Hektor Kapustik",
  // Słowenia
  "Enej Faletic", "Ziga Jancar", "Ziga Jelar", "Lovro Kos", "Anze Lanisek", "Rok Oblak", "Domen Prevc", "Timi Zajc",
  // Szwajcaria
  "Simon Ammann", "Gregor Deschwanden", "Sandro Hauswirth", "Remo Imhof", "Juri Kesseli", "Killian Peier", "Felix Trunz",
  // Turcja
  "Fatih Arda Ipcioglu",
  // Ukraina
  "Witalij Kaliniczenko", "Jewhen Marusiak",
  // USA
  "Kevin Bickner", "Jason Colby", "Tate Frantz", "Henry Loher",
  // Włochy
  "Giovanni Bresadola", "Francisco Cecon", "Alex Insam"
];

const FIS_POINTS_MAP: Record<number, number> = {
  1: 100, 2: 80, 3: 60, 4: 50, 5: 45, 6: 40, 7: 36, 8: 32, 9: 29, 10: 26,
  11: 24, 12: 22, 13: 20, 14: 18, 15: 16, 16: 15, 17: 14, 18: 13, 19: 12, 20: 11,
  21: 10, 22: 9, 23: 8, 24: 7, 25: 6, 26: 5, 27: 4, 28: 3, 29: 2, 30: 1
};

interface UserAccount {
  id: string;
  username: string;
  role: 'admin' | 'user';
  teamName: string;
  mainJumpers: string[];
  reserveJumper: string | null;
  points: number;
  jumperPoints: Record<string, number>;
}

/**
 * Zwykła, manualna suma punktów wszystkich zawodników w drużynie (5 podstawowych + rezerwa),
 * bez automatycznego zerowania czy podmieniania wyników.
 */
function calculateTeamTotalPoints(
  mainJumpers: string[],
  reserveJumper: string | null,
  jumperPoints: Record<string, number>
): number {
  const mainSum = mainJumpers.reduce((acc, name) => acc + (Number(jumperPoints[name]) || 0), 0);
  const reserveSum = reserveJumper ? (Number(jumperPoints[reserveJumper]) || 0) : 0;
  return mainSum + reserveSum;
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [loginInput, setLoginInput] = useState('');
  const [passInput, setPassInput] = useState('');
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState<'dashboard' | 'team' | 'settings' | 'contests' | 'scores' | 'admin'>('dashboard');
  const [expandedUser, setExpandedUser] = useState<string | null>(null);

  const [usersDb, setUsersDb] = useState<UserAccount[]>([
    { id: 'u-admin', username: 'Sylwek', role: 'admin', teamName: 'Lotniki', mainJumpers: ['Stefan Kraft', 'Andreas Wellinger', 'Aleksander Zniszczoł', 'Dawid Kubacki', 'Kamil Stoch'], reserveJumper: 'Piotr Żyła', points: 0, jumperPoints: {} },
    { id: 'u-user-1', username: 'Klaudia', role: 'user', teamName: 'Słodziaki', mainJumpers: ['Ryoyu Kobayashi', 'Jan Hoerl', 'Marius Lindvik', 'Peter Prevc', 'Johann Andre Forfang'], reserveJumper: 'Manuel Fettner', points: 0, jumperPoints: {} },
    { id: 'u-user-2', username: 'Artur', role: 'user', teamName: 'Śnieżne Pantery', mainJumpers: ['Pius Paschke', 'Karl Geiger', 'Gregor Deschwanden', 'Halvor Egner Granerud', 'Paweł Wąsek'], reserveJumper: 'Lovro Kos', points: 0, jumperPoints: {} },
    { id: 'u-user-3', username: 'Filip', role: 'user', teamName: 'Skrzydlate Lwy', mainJumpers: ['Domen Prevc', 'Anze Lanisek', 'Michael Hayboeck', 'Timi Zajc', 'Maciej Kot'], reserveJumper: 'Kacper Tomasiak', points: 0, jumperPoints: {} }
  ]);

  const [searchTerm, setSearchTerm] = useState('');
  
  // Wybór drużyny do ręcznego wpisywania pozycji (dostępne dla każdego gracza)
  const [selectedScoreTeamId, setSelectedScoreTeamId] = useState<string>('');
  const [teamManualPositions, setTeamManualPositions] = useState<Record<string, string>>({});
  const [importStatus, setImportStatus] = useState('');

  // Panel admina — bezpośrednia edycja punktów każdego zawodnika w drużynie
  const [adminJumperEditTeamId, setAdminJumperEditTeamId] = useState<string>('u-user-1');
  const [adminJumperDraftPoints, setAdminJumperDraftPoints] = useState<Record<string, string>>({});

  // Panel admina — zmiana loginu i hasła
  const [editUserTarget, setEditUserTarget] = useState<string>('u-user-1');
  const [newUsernameInput, setNewUsernameInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');

  useEffect(() => {
    if (usersDb.length > 0 && !selectedScoreTeamId) {
      setSelectedScoreTeamId(usersDb[0].id);
    }
  }, [usersDb, selectedScoreTeamId]);

  // Synchronizuj formularz edycji punktów zawodników w panelu admina przy zmianie wybranej drużyny lub danych
  useEffect(() => {
    const team = usersDb.find(u => u.id === adminJumperEditTeamId);
    if (!team) return;
    const draft: Record<string, string> = {};
    team.mainJumpers.forEach(name => {
      draft[name] = String(team.jumperPoints[name] ?? 0);
    });
    if (team.reserveJumper) {
      draft[team.reserveJumper] = String(team.jumperPoints[team.reserveJumper] ?? 0);
    }
    setAdminJumperDraftPoints(draft);
  }, [adminJumperEditTeamId, usersDb]);

  useEffect(() => {
    fetch('/api/users')
      .then(res => res.json())
      .then(data => {
        if (data.users && data.users.length > 0) {
          const mapped = data.users.map((d: any) => {
            let parsedMain: string[] = [];
            let parsedJp: Record<string, number> = {};
            try {
              parsedMain = typeof d.main_jumpers === 'string' ? JSON.parse(d.main_jumpers) : (d.main_jumpers || []);
            } catch (e) { parsedMain = []; }

            try {
              parsedJp = typeof d.jumper_points === 'string' ? JSON.parse(d.jumper_points) : (d.jumper_points || {});
            } catch (e) { parsedJp = {}; }

            const computedScore = calculateTeamTotalPoints(
              parsedMain,
              d.reserve_jumper || null,
              parsedJp
            );

            return {
              id: d.id,
              username: d.username,
              role: d.role,
              teamName: d.team_name || 'Moja Drużyna',
              points: computedScore,
              mainJumpers: parsedMain,
              reserveJumper: d.reserve_jumper || null,
              jumperPoints: parsedJp
            };
          });
          setUsersDb(mapped);
          if (mapped.length > 0 && !selectedScoreTeamId) {
            setSelectedScoreTeamId(mapped[0].id);
          }
          
          setCurrentUser(prev => {
            if (!prev) return null;
            const updatedFound = mapped.find((m: UserAccount) => m.id === prev.id);
            return updatedFound || prev;
          });
        }
      })
      .catch(() => console.log('Tryb offline'));
  }, [selectedScoreTeamId]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const found = usersDb.find(u => u.username.toLowerCase() === loginInput.trim().toLowerCase());
    if (found) {
      setCurrentUser(found);
    } else {
      setLoginError('Nieprawidłowy login. Dostępne: Sylwek, Klaudia, Artur, Filip');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setLoginInput('');
    setPassInput('');
  };

  const handleSaveMyTeamName = async (newName: string) => {
    if (!currentUser) return;
    const updated = usersDb.map(u => u.id === currentUser.id ? { ...u, teamName: newName } : u);
    setUsersDb(updated);
    setCurrentUser({ ...currentUser, teamName: newName });

    try {
      await fetch('/api/user/update-team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id, teamName: newName })
      });
      alert("Nazwa drużyny zapisana w bazie D1!");
    } catch (err) {
      alert("Zapisano lokalnie.");
    }
  };

  const handleAdminUpdateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsernameInput || !newPasswordInput) return alert("Wprowadź nowy login i hasło!");

    try {
      const res = await fetch('/api/admin/update-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: editUserTarget,
          newUsername: newUsernameInput,
          newPassword: newPasswordInput
        })
      });
      if (res.ok) {
        alert(`Zaktualizowano dane logowania! Nowy login: ${newUsernameInput}`);
        setNewUsernameInput('');
        setNewPasswordInput('');
        window.location.reload();
      } else {
        alert("Błąd zapisu w bazie.");
      }
    } catch (err) {
      alert("Błąd połączenia z bazą D1.");
    }
  };

  const syncRosterToDb = async (updatedUser: UserAccount) => {
    try {
      await fetch('/api/user/update-roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: updatedUser.id,
          mainJumpers: updatedUser.mainJumpers,
          reserveJumper: updatedUser.reserveJumper,
          jumperPoints: updatedUser.jumperPoints
        })
      });
    } catch (err) {
      console.log('Błąd zapisu składu');
    }
  };

  const handleAddJumper = (name: string, isReserve: boolean) => {
    if (!currentUser) return;

    for (const u of usersDb) {
      if (u.mainJumpers.includes(name) || u.reserveJumper === name) {
        if (u.id === currentUser.id) {
          return alert(`Ten skoczek jest już w Twoim składzie (${u.mainJumpers.includes(name) ? 'skład główny' : 'rezerwa'})!`);
        } else {
          return alert(`Ten skoczek został już wybrany przez drużynę "${u.teamName}" (${u.username})! W tej lidze skoczkowie nie mogą się dublować.`);
        }
      }
    }

    let nextMain = currentUser.mainJumpers;
    let nextReserve = currentUser.reserveJumper;

    if (isReserve) {
      if (currentUser.reserveJumper) return alert("Masz już rezerwowego!");
      nextReserve = name;
    } else {
      if (currentUser.mainJumpers.length >= 5) return alert("Maksymalnie 5 skoczków w składzie głównym!");
      nextMain = [...currentUser.mainJumpers, name];
    }

    const recomputedPoints = calculateTeamTotalPoints(
      nextMain,
      nextReserve,
      currentUser.jumperPoints
    );

    const updatedUser: UserAccount = {
      ...currentUser,
      mainJumpers: nextMain,
      reserveJumper: nextReserve,
      points: recomputedPoints
    };

    setCurrentUser(updatedUser);
    setUsersDb(usersDb.map(u => u.id === currentUser.id ? updatedUser : u));
    syncRosterToDb(updatedUser);
  };

  const handleRemoveJumper = (name: string, isReserve: boolean) => {
    if (!currentUser) return;
    const nextMain = isReserve ? currentUser.mainJumpers : currentUser.mainJumpers.filter(j => j !== name);
    const nextReserve = isReserve ? null : currentUser.reserveJumper;

    const recomputedPoints = calculateTeamTotalPoints(
      nextMain,
      nextReserve,
      currentUser.jumperPoints
    );

    const updatedUser: UserAccount = {
      ...currentUser,
      mainJumpers: nextMain,
      reserveJumper: nextReserve,
      points: recomputedPoints
    };

    setCurrentUser(updatedUser);
    setUsersDb(usersDb.map(u => u.id === currentUser.id ? updatedUser : u));
    syncRosterToDb(updatedUser);
  };

  // ZATWIERDZANIE RĘCZNIE WPISANYCH POZYCJI DLA WYBRANEJ DRUŻYNY
  // Dolicza nowe punkty do bieżących bez zerowania dotychczasowego dorobku (jeśli 0 pkt, punkty zostają bez zmian)
  const handleApplyTeamManualContest = async () => {
    const targetUser = usersDb.find(u => u.id === selectedScoreTeamId);
    if (!targetUser) return alert("Wybierz drużynę!");

    const newJp = { ...targetUser.jumperPoints };

    targetUser.mainJumpers.forEach(jName => {
      const posStr = teamManualPositions[jName];
      if (posStr !== undefined && posStr !== '') {
        const pos = parseInt(posStr, 10);
        if (!isNaN(pos) && pos > 0) {
          const earnedPts = FIS_POINTS_MAP[pos] || 0;
          newJp[jName] = (newJp[jName] || 0) + earnedPts;
        }
      }
    });

    if (targetUser.reserveJumper) {
      const posStr = teamManualPositions[targetUser.reserveJumper];
      if (posStr !== undefined && posStr !== '') {
        const pos = parseInt(posStr, 10);
        if (!isNaN(pos) && pos > 0) {
          const earnedPts = FIS_POINTS_MAP[pos] || 0;
          newJp[targetUser.reserveJumper] = (newJp[targetUser.reserveJumper] || 0) + earnedPts;
        }
      }
    }

    const teamTotalPoints = calculateTeamTotalPoints(
      targetUser.mainJumpers,
      targetUser.reserveJumper,
      newJp
    );

    const updatedUsers = usersDb.map(u =>
      u.id === targetUser.id ? { ...u, points: teamTotalPoints, jumperPoints: newJp } : u
    );
    setUsersDb(updatedUsers);
    if (currentUser && currentUser.id === targetUser.id) {
      setCurrentUser(updatedUsers.find(u => u.id === currentUser.id) || currentUser);
    }

    try {
      await fetch('/api/admin/update-points', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: targetUser.id, points: teamTotalPoints, jumperPoints: newJp })
      });
      setImportStatus(`Sukces! Zaktualizowano punkty dla drużyny: ${targetUser.teamName}`);
      setTeamManualPositions({});
    } catch (err) {
      alert("Błąd zapisu punktów w bazie.");
    }
  };

  // PANEL ADMINA: bezpośrednia edycja i zapis punktów poszczególnych zawodników w drużynie
  const handleSaveAdminJumperPoints = async () => {
    const targetUser = usersDb.find(u => u.id === adminJumperEditTeamId);
    if (!targetUser) return;

    const updatedJp: Record<string, number> = { ...targetUser.jumperPoints };

    const allTeamJumpers = [
      ...targetUser.mainJumpers,
      ...(targetUser.reserveJumper ? [targetUser.reserveJumper] : [])
    ];

    for (const jName of allTeamJumpers) {
      const rawVal = adminJumperDraftPoints[jName];
      const parsed = parseInt(rawVal ?? '0', 10);
      if (isNaN(parsed)) {
        return alert(`Nieprawidłowa wartość punktów dla zawodnika: ${jName}`);
      }
      updatedJp[jName] = parsed;
    }

    const newTotalPoints = calculateTeamTotalPoints(
      targetUser.mainJumpers,
      targetUser.reserveJumper,
      updatedJp
    );

    const updatedUsers = usersDb.map(u =>
      u.id === targetUser.id ? { ...u, points: newTotalPoints, jumperPoints: updatedJp } : u
    );
    setUsersDb(updatedUsers);
    if (currentUser && currentUser.id === targetUser.id) {
      setCurrentUser(updatedUsers.find(u => u.id === currentUser.id) || currentUser);
    }

    try {
      await fetch('/api/admin/update-points', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: targetUser.id,
          points: newTotalPoints,
          jumperPoints: updatedJp
        })
      });
      alert(`Zapisano punkty zawodników dla drużyny "${targetUser.teamName}" (Suma: ${newTotalPoints} pkt).`);
    } catch (err) {
      alert("Błąd zapisu punktów zawodników w bazie D1.");
    }
  };

  const handleResetLeague = async () => {
    if (!window.confirm("Czy na pewno chcesz zresetować ligę? Wyczyszczone zostaną punkty i składy przed draftem!")) return;

    const resetUsers = usersDb.map(u => ({
      ...u,
      points: 0,
      mainJumpers: [],
      reserveJumper: null,
      jumperPoints: {}
    }));

    setUsersDb(resetUsers);
    if (currentUser) {
      setCurrentUser(resetUsers.find(u => u.id === currentUser.id) || null);
    }

    for (const u of resetUsers) {
      await fetch('/api/admin/update-points', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: u.id, points: 0, jumperPoints: {} })
      }).catch(() => {});
      await fetch('/api/user/update-roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: u.id, mainJumpers: [], reserveJumper: null, jumperPoints: {} })
      }).catch(() => {});
    }

    alert("Dane ligi zostały pomyślnie zresetowane!");
  };

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900/80 border border-slate-800 rounded-2xl p-8 shadow-2xl space-y-6 backdrop-blur">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 bg-blue-600/20 border border-blue-500/30 rounded-2xl flex items-center justify-center mx-auto text-blue-400">
              <Trophy className="w-6 h-6 text-yellow-400" />
            </div>
            <h1 className="text-xl font-bold">Skoki Fantasy PŚ</h1>
            <p className="text-xs text-slate-400">Panel Logowania Ligi</p>
          </div>

          {loginError && (
            <div className="p-3 bg-red-950/40 border border-red-500/30 rounded-xl text-red-300 text-xs">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Login (Sylwek, Klaudia, Artur, Filip)</label>
              <input 
                type="text" 
                value={loginInput}
                onChange={e => setLoginInput(e.target.value)}
                required
                placeholder="Wpisz login..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Hasło</label>
              <input 
                type="password" 
                value={passInput}
                onChange={e => setPassInput(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <button 
              type="submit"
              className="w-full py-3 bg-blue-600 hover:bg-blue-500 font-bold text-xs rounded-xl transition shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4" /> Zaloguj do Ligi
            </button>
          </form>
        </div>
      </div>
    );
  }

  const usersWithTotals = usersDb.map(user => ({
    user,
    totalPoints: calculateTeamTotalPoints(user.mainJumpers, user.reserveJumper, user.jumperPoints)
  }));

  const sortedUsers = [...usersWithTotals].sort((a, b) => b.totalPoints - a.totalPoints);
  const filteredJumpers = INITIAL_JUMPERS.filter(j => j.toLowerCase().includes(searchTerm.toLowerCase()));

  const selectedScoreTeam = usersDb.find(u => u.id === selectedScoreTeamId);
  const adminSelectedEditTeam = usersDb.find(u => u.id === adminJumperEditTeamId);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-600/20 border border-blue-500/30 rounded-xl text-blue-400">
            <Trophy className="w-6 h-6 text-yellow-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-indigo-300 bg-clip-text text-transparent">
              Skoki Fantasy PŚ
            </h1>
            <p className="text-xs text-slate-400">Drużyna: <strong>{currentUser.teamName}</strong></p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-slate-300 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-green-400" /> {currentUser.username} ({currentUser.role === 'admin' ? 'Admin' : 'Gracz'})
          </span>
          <button 
            onClick={handleLogout}
            className="p-2 bg-red-950/40 hover:bg-red-900/60 border border-red-500/30 rounded-lg text-red-300 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <nav className="bg-slate-900/40 border-b border-slate-800/80 px-6 flex gap-2 overflow-x-auto">
        <button 
          onClick={() => setActiveTab('dashboard')}
          className={`py-3 px-4 text-sm font-medium border-b-2 flex items-center gap-2 transition whitespace-nowrap ${activeTab === 'dashboard' ? 'border-blue-500 text-blue-400 bg-blue-500/5' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
        >
          <Trophy className="w-4 h-4" /> Klasyfikacja Generalna ({sortedUsers.length} Graczy)
        </button>
        <button 
          onClick={() => setActiveTab('team')}
          className={`py-3 px-4 text-sm font-medium border-b-2 flex items-center gap-2 transition whitespace-nowrap ${activeTab === 'team' ? 'border-blue-500 text-blue-400 bg-blue-500/5' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
        >
          <Users className="w-4 h-4" /> Moja Drużyna ({currentUser.mainJumpers.length}/5)
        </button>
        <button 
          onClick={() => setActiveTab('settings')}
          className={`py-3 px-4 text-sm font-medium border-b-2 flex items-center gap-2 transition whitespace-nowrap ${activeTab === 'settings' ? 'border-blue-500 text-blue-400 bg-blue-500/5' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
        >
          <Edit3 className="w-4 h-4" /> Ustawienia Drużyny
        </button>
        <button 
          onClick={() => setActiveTab('contests')}
          className={`py-3 px-4 text-sm font-medium border-b-2 flex items-center gap-2 transition whitespace-nowrap ${activeTab === 'contests' ? 'border-blue-500 text-blue-400 bg-blue-500/5' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
        >
          <FileText className="w-4 h-4" /> Klasyfikacja Fantasy
        </button>
        <button 
          onClick={() => setActiveTab('scores')}
          className={`py-3 px-4 text-sm font-medium border-b-2 flex items-center gap-2 transition whitespace-nowrap ${activeTab === 'scores' ? 'border-emerald-500 text-emerald-400 bg-emerald-500/5' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
        >
          <Send className="w-4 h-4" /> Wpisz Wyniki
        </button>
        {currentUser.role === 'admin' && (
          <button 
            onClick={() => setActiveTab('admin')}
            className={`py-3 px-4 text-sm font-medium border-b-2 flex items-center gap-2 transition whitespace-nowrap ${activeTab === 'admin' ? 'border-yellow-500 text-yellow-400 bg-yellow-500/5' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
          >
            <Shield className="w-4 h-4" /> Panel Sterowania Admina
          </button>
        )}
      </nav>

      <main className="flex-1 p-6 max-w-6xl mx-auto w-full space-y-6">
        
        {activeTab === 'dashboard' && (
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-slate-200 flex items-center gap-2">
              <Award className="w-5 h-5 text-yellow-400" /> Tabela Ligi
            </h2>
            
            <div className="space-y-3">
              {sortedUsers.map(({ user, totalPoints }, index) => {
                const isExpanded = expandedUser === user.id;

                return (
                  <div key={user.id} className="border border-slate-800 bg-slate-950/70 rounded-xl overflow-hidden transition">
                    <div 
                      onClick={() => setExpandedUser(isExpanded ? null : user.id)}
                      className="p-4 flex items-center justify-between cursor-pointer hover:bg-slate-900/50 transition"
                    >
                      <div className="flex items-center gap-4">
                        <span className={`w-7 h-7 flex items-center justify-center font-bold text-xs rounded-lg ${index === 0 ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/40' : index === 1 ? 'bg-slate-300/20 text-slate-300 border border-slate-400/40' : index === 2 ? 'bg-amber-700/20 text-amber-500 border border-amber-600/40' : 'bg-slate-800 text-slate-400'}`}>
                          {index + 1}
                        </span>
                        <div>
                          <h3 className="font-bold text-sm text-white">{user.teamName}</h3>
                          <p className="text-xs text-slate-500">Gracz: {user.username}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4">
                        <span className="text-base font-extrabold text-blue-400">{totalPoints} pkt</span>
                        {isExpanded ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5
