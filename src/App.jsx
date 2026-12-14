import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  UserPlus,
  Utensils,
  History,
  Search,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  Download,
  RefreshCw,
  Upload,
  ShieldCheck,
  HeartHandshake,
  Trash2,
  Smartphone
} from 'lucide-react';

const STORAGE_BENEFICIARIES = 'mesa_solidaria_beneficiaries_v1';
const STORAGE_MEALS = 'mesa_solidaria_meals_v1';

// Calcula assinatura visual compacta (64 dimensões em escala de cinza normalizada) para comparação local offline/online
async function computeFaceDescriptor(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext('2d');
      // Recorta região central do rosto
      const size = Math.min(img.width, img.height);
      const sx = (img.width - size) / 2;
      const sy = (img.height - size) / 2;
      ctx.drawImage(img, sx, sy, size, size, 0, 0, 16, 16);
      const data = ctx.getImageData(0, 0, 16, 16).data;
      const gray = [];
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) {
        const g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        gray.push(g);
        sum += g;
      }
      const mean = sum / gray.length;
      const norm = Math.sqrt(gray.reduce((acc, v) => acc + (v - mean) ** 2, 0)) || 1;
      resolve(gray.map((v) => (v - mean) / norm));
    };
    img.src = dataUrl;
  });
}

function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return Math.max(0, Math.min(1, (dot + 1) / 2));
}

function CameraCapture({ label, onCapture }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [active, setActive] = useState(false);
  const [facingMode, setFacingMode] = useState('environment');
  const [error, setError] = useState('');

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setActive(false);
  };

  const startCamera = async (mode = facingMode) => {
    setError('');
    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode, width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false
      });
      streamRef.current = stream;
      setActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch (err) {
      setError('Não foi possível acessar a câmera. Verifique a permissão no navegador ou envie uma foto da galeria.');
    }
  };

  useEffect(() => () => stopCamera(), []);

  const takePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    const size = Math.min(video.videoWidth || 480, video.videoHeight || 480);
    canvas.width = 400;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    const sx = ((video.videoWidth || 480) - size) / 2;
    const sy = ((video.videoHeight || 480) - size) / 2;
    ctx.drawImage(video, sx, sy, size, size, 0, 0, 400, 400);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    stopCamera();
    onCapture(dataUrl);
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onCapture(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-3">
      {error && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
          {error}
        </div>
      )}

      {!active ? (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => startCamera(facingMode)}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 text-white font-semibold text-sm shadow-sm active:scale-95 transition"
          >
            <Camera className="w-4 h-4" />
            {label}
          </button>
          <label className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white border border-slate-300 text-slate-700 font-semibold text-sm cursor-pointer active:scale-95 transition">
            <Upload className="w-4 h-4" />
            Galeria
            <input type="file" accept="image/*" capture="user" onChange={handleFile} className="hidden" />
          </label>
        </div>
      ) : (
        <div className="relative rounded-2xl overflow-hidden bg-black aspect-square max-w-xs mx-auto border-2 border-emerald-500">
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="w-48 h-56 rounded-full border-2 border-dashed border-emerald-400/80" />
          </div>
          <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                const next = facingMode === 'user' ? 'environment' : 'user';
                setFacingMode(next);
                startCamera(next);
              }}
              className="p-2.5 rounded-full bg-slate-900/80 text-white"
              title="Inverter câmera"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={takePhoto}
              className="flex-1 py-2.5 px-4 rounded-full bg-emerald-500 text-white font-bold text-sm shadow-lg"
            >
              Capturar Rosto
            </button>
            <button
              type="button"
              onClick={stopCamera}
              className="py-2.5 px-3 rounded-full bg-slate-900/80 text-white text-xs"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState('entregar');
  const [beneficiaries, setBeneficiaries] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_BENEFICIARIES) || '[]');
    } catch {
      return [];
    }
  });
  const [meals, setMeals] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_MEALS) || '[]');
    } catch {
      return [];
    }
  });

  // Form cadastro
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [restrictions, setRestrictions] = useState('');
  const [referencePoint, setReferencePoint] = useState('');
  const [photo, setPhoto] = useState('');
  const [consent, setConsent] = useState(false);
  const [toast, setToast] = useState(null);

  // Entrega & Busca
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPerson, setSelectedPerson] = useState(null);
  const [matchScore, setMatchScore] = useState(null);
  const [mealType, setMealType] = useState('Almoço');
  const [useGps, setUseGps] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_BENEFICIARIES, JSON.stringify(beneficiaries));
  }, [beneficiaries]);

  useEffect(() => {
    localStorage.setItem(STORAGE_MEALS, JSON.stringify(meals));
  }, [meals]);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!name.trim()) return showToast('Informe o nome ou apelido da pessoa.', 'error');
    if (!consent) return showToast('Confirme o consentimento de cadastro.', 'error');

    const descriptor = photo ? await computeFaceDescriptor(photo) : null;
    const newPerson = {
      id: `ben-${Date.now()}`,
      name: name.trim(),
      nickname: nickname.trim(),
      restrictions: restrictions.trim(),
      referencePoint: referencePoint.trim(),
      photo,
      descriptor,
      createdAt: new Date().toISOString()
    };

    setBeneficiaries((prev) => [newPerson, ...prev]);
    setName('');
    setNickname('');
    setRestrictions('');
    setReferencePoint('');
    setPhoto('');
    setConsent(false);
    setSelectedPerson(newPerson);
    setMatchScore(null);
    setTab('entregar');
    showToast(`Cadastro de ${newPerson.name} salvo com sucesso!`);
  };

  const handleFaceIdentify = async (capturedDataUrl) => {
    const withPhotos = beneficiaries.filter((b) => b.descriptor);
    if (withPhotos.length === 0) {
      showToast('Nenhuma pessoa cadastrada com foto ainda.', 'error');
      return;
    }

    const queryDesc = await computeFaceDescriptor(capturedDataUrl);
    let best = null;
    let bestScore = -1;

    for (const person of withPhotos) {
      const score = cosineSimilarity(queryDesc, person.descriptor);
      if (score > bestScore) {
        bestScore = score;
        best = person;
      }
    }

    if (best && bestScore >= 0.72) {
      setSelectedPerson(best);
      setMatchScore(Math.round(bestScore * 100));
      showToast(`Identificado: ${best.name} (${Math.round(bestScore * 100)}% de similaridade)`);
    } else {
      showToast('Rosto não localizado com segurança. Tente buscar pelo nome ou cadastrar.', 'error');
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const mealsToday = meals.filter((m) => m.date === todayStr);

  const alreadyReceivedToday = selectedPerson
    ? mealsToday.some((m) => m.beneficiaryId === selectedPerson.id && m.mealType === mealType)
    : false;

  const handleConfirmDelivery = () => {
    if (!selectedPerson) return;

    const recordDelivery = (coordsText = '') => {
      const newMeal = {
        id: `meal-${Date.now()}`,
        beneficiaryId: selectedPerson.id,
        beneficiaryName: selectedPerson.name,
        mealType,
        date: todayStr,
        time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        location: coordsText
      };
      setMeals((prev) => [newMeal, ...prev]);
      showToast(`${mealType} registrado para ${selectedPerson.name}!`);
      setSelectedPerson(null);
      setMatchScore(null);
    };

    if (useGps && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          recordDelivery(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
        },
        () => recordDelivery('GPS indisponível'),
        { timeout: 4000 }
      );
    } else {
      recordDelivery('');
    }
  };

  const exportCsv = () => {
    const header = 'Data,Hora,Beneficiario,Refeicao,Localizacao
';
    const rows = meals
      .map((m) => `"${m.date}","${m.time}","${m.beneficiaryName}","${m.mealType}","${m.location || ''}"`)
      .join('
');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mesa-solidaria-entregas-${todayStr}.csv`;
    a.click();
  };

  const filteredBeneficiaries = beneficiaries.filter((b) => {
    const q = searchQuery.toLowerCase();
    return (
      b.name.toLowerCase().includes(q) ||
      (b.nickname && b.nickname.toLowerCase().includes(q)) ||
      (b.referencePoint && b.referencePoint.toLowerCase().includes(q))
    );
  });

  return (
    <div className="min-h-screen bg-slate-50 pb-24 max-w-md mx-auto shadow-xl border-x border-slate-200">
      {/* Cabeçalho */}
      <header className="bg-emerald-600 text-white px-4 py-4 sticky top-0 z-20 shadow">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <HeartHandshake className="w-7 h-7" />
            <div>
              <h1 className="font-bold text-lg leading-tight">Mesa Solidária</h1>
              <p className="text-xs text-emerald-100">
                Hoje: <strong>{mealsToday.length}</strong> refeições • <strong>{beneficiaries.length}</strong> cadastros
              </p>
            </div>
          </div>

          {installPrompt && (
            <button
              onClick={() => installPrompt.prompt()}
              className="flex items-center gap-1 bg-white text-emerald-700 px-2.5 py-1.5 rounded-lg text-xs font-bold shadow"
            >
              <Smartphone className="w-3.5 h-3.5" /> Instalar App
            </button>
          )}
        </div>
      </header>

      {toast && (
        <div
          className={`mx-4 mt-3 p-3 rounded-xl text-sm font-medium flex items-center gap-2 shadow ${
            toast.type === 'error'
              ? 'bg-red-600 text-white'
              : 'bg-emerald-800 text-white'
          }`}
        >
          {toast.type === 'error' ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{toast.msg}</span>
        </div>
      )}

      <main className="p-4 space-y-4">
        {/* ABA 1: ENTREGAR REFEIÇÃO */}
        {tab === 'entregar' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <h2 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <Camera className="w-4 h-4 text-emerald-600" />
                1. Identificar pela Câmera
              </h2>
              <CameraCapture label="Ler Rosto" onCapture={handleFaceIdentify} />
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <h2 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <Search className="w-4 h-4 text-emerald-600" />
                2. Ou Buscar pelo Nome / Apelido
              </h2>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Digite o nome, apelido ou local..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-emerald-500"
              />

              {beneficiaries.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">
                  Nenhum cadastro encontrado. Toque em <strong>Cadastrar</strong> abaixo para incluir a primeira pessoa.
                </p>
              ) : (
                <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                  {filteredBeneficiaries.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => {
                        setSelectedPerson(person);
                        setMatchScore(null);
                      }}
                      className={`w-full py-2.5 px-2 flex items-center gap-3 text-left rounded-xl transition ${
                        selectedPerson?.id === person.id ? 'bg-emerald-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      {person.photo ? (
                        <img src={person.photo} alt={person.name} className="w-11 h-11 rounded-full object-cover border border-slate-200" />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center">
                          {person.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-sm text-slate-900 truncate">
                          {person.name} {person.nickname ? `(${person.nickname})` : ''}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {person.referencePoint || 'Sem ponto de referência'}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {selectedPerson && (
              <div className="bg-white p-4 rounded-2xl border-2 border-emerald-500 shadow-md space-y-4">
                <div className="flex items-center gap-3">
                  {selectedPerson.photo ? (
                    <img src={selectedPerson.photo} alt={selectedPerson.name} className="w-16 h-16 rounded-2xl object-cover" />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 font-bold text-xl flex items-center justify-center">
                      {selectedPerson.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="font-bold text-base text-slate-900">{selectedPerson.name}</div>
                    {selectedPerson.nickname && (
                      <div className="text-xs text-slate-500">Conhecido como: {selectedPerson.nickname}</div>
                    )}
                    {matchScore && (
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                        Reconhecimento facial: {matchScore}%
                      </span>
                    )}
                  </div>
                </div>

                {selectedPerson.restrictions && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
                    ⚠️ Atenção (Restrição / Alergia): {selectedPerson.restrictions}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Tipo de Refeição</label>
                  <div className="grid grid-cols-2 gap-2">
                    {['Café da Manhã', 'Almoço', 'Jantar', 'Kit Lanche'].map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setMealType(type)}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                          mealType === type
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={useGps}
                    onChange={(e) => setUseGps(e.target.checked)}
                    className="rounded text-emerald-600"
                  />
                  <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                  Registrar localização GPS da entrega
                </label>

                {alreadyReceivedToday && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Aviso:</strong> {selectedPerson.name} já retirou <strong>{mealType}</strong> hoje. Você ainda pode confirmar se for uma exceção.
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleConfirmDelivery}
                  className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg active:scale-95 transition"
                >
                  Confirmar Entrega ({mealType})
                </button>
              </div>
            )}
          </div>
        )}

        {/* ABA 2: CADASTRAR PESSOA */}
        {tab === 'cadastrar' && (
          <form onSubmit={handleRegister} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h2 className="font-bold text-base text-slate-800">Novo Cadastro</h2>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Foto do Rosto (para reconhecimento)</label>
              {photo ? (
                <div className="flex items-center gap-3">
                  <img src={photo} alt="Preview" className="w-20 h-20 rounded-2xl object-cover border border-emerald-500" />
                  <button
                    type="button"
                    onClick={() => setPhoto('')}
                    className="text-xs text-red-600 font-semibold underline"
                  >
                    Tirar outra foto
                  </button>
                </div>
              ) : (
                <CameraCapture label="Tirar Foto" onCapture={setPhoto} />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nome Completo ou Social *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: João da Silva"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Apelido (opcional)</label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Como é conhecido na rua"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Restrições Alimentares / Alergias</label>
              <input
                type="text"
                value={restrictions}
                onChange={(e) => setRestrictions(e.target.value)}
                placeholder="Ex.: Diabetes, alergia a camarão, hipertensão..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Ponto de Referência</label>
              <input
                type="text"
                value={referencePoint}
                onChange={(e) => setReferencePoint(e.target.value)}
                placeholder="Ex.: Praça da Matriz, Terminal..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 rounded text-emerald-600"
              />
              <span>
                <ShieldCheck className="w-3.5 h-3.5 inline text-emerald-600 mr-1" />
                A pessoa concordou com o registro dos dados e foto exclusivamente para controle social das refeições (LGPD).
              </span>
            </label>

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow"
            >
              Salvar Cadastro
            </button>
          </form>
        )}

        {/* ABA 3: HISTÓRICO E RELATÓRIO */}
        {tab === 'historico' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
              <div>
                <h2 className="font-bold text-slate-800 text-sm">Entregas Registradas</h2>
                <p className="text-xs text-slate-500">Total acumulado: {meals.length} refeições</p>
              </div>
              <button
                type="button"
                onClick={exportCsv}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
              >
                <Download className="w-3.5 h-3.5" /> Baixar CSV
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100">
              {meals.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-8">Nenhuma entrega registrada ainda.</p>
              ) : (
                meals.map((m) => (
                  <div key={m.id} className="p-3.5 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm text-slate-900">{m.beneficiaryName}</div>
                      <div className="text-xs text-slate-500">
                        {m.mealType} • {m.date.split('-').reverse().join('/')} às {m.time}
                      </div>
                      {m.location && <div className="text-[11px] text-emerald-700 mt-0.5">📍 {m.location}</div>}
                    </div>
                    <button
                      onClick={() => setMeals((prev) => prev.filter((item) => item.id !== m.id))}
                      className="p-2 text-slate-400 hover:text-red-600"
                      title="Remover registro"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>

      {/* Barra de Navegação Inferior (Mobile) */}
      <nav className="fixed bottom-0 inset-x-0 max-w-md mx-auto bg-white border-t border-slate-200 grid grid-cols-3 py-2 z-30">
        <button
          onClick={() => setTab('entregar')}
          className={`flex flex-col items-center gap-1 py-1 text-xs font-semibold ${
            tab === 'entregar' ? 'text-emerald-600' : 'text-slate-500'
          }`}
        >
          <Utensils className="w-5 h-5" />
          Entregar
        </button>
        <button
          onClick={() => setTab('cadastrar')}
          className={`flex flex-col items-center gap-1 py-1 text-xs font-semibold ${
            tab === 'cadastrar' ? 'text-emerald-600' : 'text-slate-500'
          }`}
        >
          <UserPlus className="w-5 h-5" />
          Cadastrar
        </button>
        <button
          onClick={() => setTab('historico')}
          className={`flex flex-col items-center gap-1 py-1 text-xs font-semibold ${
            tab === 'historico' ? 'text-emerald-600' : 'text-slate-500'
          }`}
        >
          <History className="w-5 h-5" />
          Histórico
        </button>
      </nav>
    </div>
  );
}
