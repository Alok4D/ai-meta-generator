"use client";

import { useState, useCallback, useEffect } from "react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useSelector, useDispatch } from "react-redux";
import type { RootState } from "@/lib/redux/store";
import { updateCredits } from "@/lib/feature/auth/authSlice";
import { useUploadImageMutation, useRegenerateMetadataMutation } from "@/lib/feature/upload/uploadApi";
import Swal from 'sweetalert2';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Settings2, Settings, Download, Trash2, Wand2, RefreshCw, Sparkles, AlertCircle } from "lucide-react";

import { SettingsSidebar } from "./_components/SettingsSidebar";
import { UploadSection } from "./_components/UploadSection";
import { GeneratedResults } from "./_components/GeneratedResults";

export default function Dashboard() {
  
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageDimensions, setImageDimensions] = useState<{width: number, height: number} | null>(null);
  const [metadata, setMetadata] = useState<any>(null);
  
  // Advanced Settings State
  const [platform, setPlatform] = useState('general');
  const [titleLength, setTitleLength] = useState([157]);
  const [descriptionLength, setDescriptionLength] = useState([200]);
  const [keywordCount, setKeywordCount] = useState([41]);
  const [usePrefix, setUsePrefix] = useState(false);
  const [prefix, setPrefix] = useState('');
  const [useSuffix, setUseSuffix] = useState(false);
  const [suffix, setSuffix] = useState('');
  const [useNegativeTitle, setUseNegativeTitle] = useState(false);
  const [negativeTitleWords, setNegativeTitleWords] = useState('');
  const [useNegativeKeywords, setUseNegativeKeywords] = useState(false);
  const [negativeKeywords, setNegativeKeywords] = useState('');
  const [isAi, setIsAi] = useState(true);
  const [aiModel, setAiModel] = useState('Leonardo');
  const [customPrompt, setCustomPrompt] = useState('');

  const user = useSelector((state: RootState) => state.auth.user);
  const dispatch = useDispatch();
  const router = useRouter();

  const [uploadImage, { isLoading: uploading }] = useUploadImageMutation();
  const [regenerateMetadata, { isLoading: isRegenerating }] = useRegenerateMetadataMutation();

  useEffect(() => {
    if (!user) {
      router.push("/login");
    }
  }, [user, router]);

  // Load settings from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('metaGenSettings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.platform) setPlatform(parsed.platform);
        if (parsed.titleLength) setTitleLength([parsed.titleLength]);
        if (parsed.descriptionLength) setDescriptionLength([parsed.descriptionLength]);
        if (parsed.keywordCount) setKeywordCount([parsed.keywordCount]);
        if (parsed.usePrefix !== undefined) setUsePrefix(parsed.usePrefix);
        if (parsed.prefix) setPrefix(parsed.prefix);
        if (parsed.useSuffix !== undefined) setUseSuffix(parsed.useSuffix);
        if (parsed.suffix) setSuffix(parsed.suffix);
        if (parsed.useNegativeTitle !== undefined) setUseNegativeTitle(parsed.useNegativeTitle);
        if (parsed.negativeTitleWords) setNegativeTitleWords(parsed.negativeTitleWords);
        if (parsed.useNegativeKeywords !== undefined) setUseNegativeKeywords(parsed.useNegativeKeywords);
        if (parsed.negativeKeywords) setNegativeKeywords(parsed.negativeKeywords);
        if (parsed.isAi !== undefined) setIsAi(parsed.isAi);
        if (parsed.aiModel) setAiModel(parsed.aiModel);
        if (parsed.customPrompt !== undefined) setCustomPrompt(parsed.customPrompt);
      } catch (e) {
        console.error("Failed to parse settings");
      }
    }
  }, []);

  // Save settings to localStorage when they change
  useEffect(() => {
    const settings = {
      platform,
      titleLength: titleLength[0],
      descriptionLength: descriptionLength[0],
      keywordCount: keywordCount[0],
      usePrefix, prefix,
      useSuffix, suffix,
      useNegativeTitle, negativeTitleWords,
      useNegativeKeywords, negativeKeywords,
      isAi, aiModel,
      customPrompt
    };
    localStorage.setItem('metaGenSettings', JSON.stringify(settings));
  }, [platform, titleLength, descriptionLength, keywordCount, usePrefix, prefix, useSuffix, suffix, useNegativeTitle, negativeTitleWords, useNegativeKeywords, negativeKeywords, isAi, aiModel, customPrompt]);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      const selectedFile = acceptedFiles[0]!;
      setFile(selectedFile);
      setMetadata(null);

      const objectUrl = URL.createObjectURL(selectedFile);
      setPreviewUrl(objectUrl);

      if (selectedFile.type.startsWith("image/")) {
        const img = new window.Image();
        img.onload = () => {
          setImageDimensions({ width: img.width, height: img.height });
        };
        img.src = objectUrl;
      } else {
        setImageDimensions({ width: 0, height: 0 });
      }
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "image/jpeg": [],
      "image/png": [],
      "image/svg+xml": [],
      "image/webp": [],
      "image/avif": [],
      "application/postscript": [".eps"],
    },
    maxFiles: 1,
  });

  const handleUpload = async () => {
    if (!file) {
      toast.error("Please upload an image first.");
      return;
    }

    if (user && user.credits <= 0) {
      const result = await Swal.fire({
        title: 'Credits Empty!',
        text: "You don't have enough credits to generate metadata.",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#3085d6',
        cancelButtonColor: '#d33',
        confirmButtonText: 'Buy Credits'
      });
      if (result.isConfirmed) {
        router.push("/dashboard/pricing");
      }
      return;
    }

    const hasSeenWarning = localStorage.getItem("hasSeenGenerateWarning");
    if (!hasSeenWarning) {
      const result = await Swal.fire({
        title: 'Generate Metadata?',
        html: `This action will cost <strong>1 credit</strong> from your account.<br/><br/>
               <div style="display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 10px;">
                 <input type="checkbox" id="dontShowAgain" style="cursor: pointer; width: 16px; height: 16px;" />
                 <label for="dontShowAgain" style="cursor: pointer; font-size: 14px;">Don't show this again</label>
               </div>`,
        icon: 'info',
        showCancelButton: true,
        confirmButtonColor: '#3085d6',
        cancelButtonColor: '#d33',
        confirmButtonText: 'Yes, proceed',
        preConfirm: () => {
          const checkbox = document.getElementById('dontShowAgain') as HTMLInputElement;
          return checkbox?.checked;
        }
      });

      if (!result.isConfirmed) return;

      if (result.value) {
        localStorage.setItem("hasSeenGenerateWarning", "true");
      }
    }
    
    const formData = new FormData();
    formData.append("image", file);
    formData.append("platform", platform);
    formData.append("titleLength", (titleLength[0] || (platform === 'freepik' ? 85 : 157)).toString());
    formData.append("descriptionLength", (descriptionLength[0] || 200).toString());
    formData.append("keywordCount", (keywordCount[0] || (platform === 'freepik' ? 40 : 41)).toString());
    formData.append("isAi", isAi ? "true" : "false");
    formData.append("aiModel", aiModel || "Leonardo");
    if (prefix) formData.append("prefix", prefix);
    if (suffix) formData.append("suffix", suffix);
    if (negativeTitleWords) formData.append("negativeTitleWords", negativeTitleWords);
    if (negativeKeywords) formData.append("negativeKeywords", negativeKeywords);
    if (customPrompt.trim()) formData.append("customPrompt", customPrompt.trim());

    try {
      const data = await uploadImage(formData).unwrap();
      
      toast.success("Metadata generated successfully!");
      setMetadata(data.metadata);
      dispatch(updateCredits(data.creditsRemaining));
    } catch (error: any) {
      toast.error(error.data?.error || "Upload failed");
    }
  };

  const handleRegenerate = async () => {
    if (!metadata || !metadata.imageUrl) {
      toast.error("No image found to regenerate");
      return;
    }

    if (user && user.credits < 2) {
      toast.error("Not enough credits. Regenerating costs 2 credits.");
      return;
    }

    const result = await Swal.fire({
      title: 'Regenerate Metadata?',
      text: "This action will cost 2 credits from your account.",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Yes, regenerate!'
    });

    if (result.isConfirmed) {
      try {
        const payload = {
          imageUrl: metadata.imageUrl,
          platform,
          titleLength: titleLength[0] || (platform === 'freepik' ? 85 : 157),
          descriptionLength: descriptionLength[0] || 200,
          keywordCount: keywordCount[0] || (platform === 'freepik' ? 40 : 41),
          prefix: prefix || '',
          suffix: suffix || '',
          negativeTitleWords: negativeTitleWords || '',
          negativeKeywords: negativeKeywords || '',
          isAi,
          aiModel,
          customPrompt: customPrompt.trim(),
          previousMetadata: {
            title: metadata.title || '',
            description: metadata.description || '',
            keywords: Array.isArray(metadata.keywords) ? metadata.keywords : [],
          }
        };
        const data = await regenerateMetadata(payload).unwrap();
        toast.success("Metadata regenerated successfully!");
        setMetadata(data.metadata);
        dispatch(updateCredits(data.creditsRemaining));
      } catch (error: any) {
        toast.error(error.data?.error || "Failed to regenerate metadata");
      }
    }
  };

  const handleDownloadTXT = () => {
    if (!metadata) return;
    let content = '';
    if (metadata.platform === 'freepik') {
      content = `Title:\n${metadata.title}\n\n`;
      if (metadata.isAi === true || metadata.is_ai === 'yes') {
        content += `Created with AI: Yes\n`;
        content += `AI Base Model: ${metadata.aiModel || 'Leonardo'}\n`;
        content += `AI Prompt:\n${metadata.aiPrompt || ''}\n\n`;
      } else {
        content += `Created with AI: No\n\n`;
      }
      content += `Keywords:\n${metadata.keywords.join(", ")}`;
    } else if (metadata.platform === 'both') {
      content = `Adobe Title:\n${metadata.title}\n\nAdobe Category:\n${metadata.adobeCategory}\n\n`;
      content += `Shutterstock Description:\n${metadata.description}\n\nShutterstock Category:\n${metadata.shutterstockCategory}\n\n`;
      content += `Keywords:\n${metadata.keywords.join(", ")}`;
    } else {
      const labelText = metadata.platform === 'shutterstock' ? 'Description' : 'Title';
      const mainText = metadata.platform === 'shutterstock' ? metadata.description : metadata.title;
      content = `${labelText}:\n${mainText}\n\nCategory:\n${metadata.category}\n\nKeywords:\n${metadata.keywords.join(", ")}`;
    }
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${file?.name?.split('.')[0] || 'metadata'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadCSV = () => {
    if (!metadata) return;
    const filename = file?.name || 'image.jpg';
    let csvContent = '';
    if (metadata.platform === 'freepik') {
      // Magnific / Freepik CSV format:
      // Semicolon-delimited, no quotes, comma-separated tags
      // Header: filename;title;tags;is_ai;ai_prompt;ai_model;people_count
      const safeTitle = (metadata.title || '').replace(/;/g, ' ').replace(/[\r\n]+/g, ' ').trim();
      const safeTags = (metadata.keywords || []).map((k: string) => k.replace(/;/g, '').trim()).join(',');
      const isAiText = (metadata.isAi === true || metadata.is_ai === 'yes') ? 'yes' : 'no';
      const safeAiPrompt = isAiText === 'yes' ? (metadata.aiPrompt || metadata.ai_prompt || '').replace(/;/g, ' ').replace(/[\r\n]+/g, ' ').trim() : '';
      const safeAiModel = isAiText === 'yes' ? (metadata.aiModel || metadata.ai_model || (aiModel || 'Leonardo')).replace(/;/g, '').trim() : '';
      const peopleCount = metadata.peopleCount !== undefined ? metadata.peopleCount : (metadata.people_count ?? 0);
      
      csvContent = `filename;title;tags;is_ai;ai_prompt;ai_model;people_count\n${filename};${safeTitle};${safeTags};${isAiText};${safeAiPrompt};${safeAiModel};${peopleCount}`;
    } else if (metadata.platform === 'both') {
      const safeTitle = metadata.title ? metadata.title.replace(/"/g, '""') : '';
      const safeDesc = metadata.description ? metadata.description.replace(/"/g, '""') : '';
      const safeKeywords = metadata.keywords ? metadata.keywords.join(",").replace(/"/g, '""') : '';
      csvContent = `Filename,Adobe Title,Adobe Category,Shutterstock Description,Shutterstock Category,Keywords\n"${filename}","${safeTitle}","${metadata.adobeCategory}","${safeDesc}","${metadata.shutterstockCategory}","${safeKeywords}"`;
    } else {
      const mainText = metadata.platform === 'shutterstock' ? metadata.description : metadata.title;
      const safeTitle = mainText ? mainText.replace(/"/g, '""') : '';
      const safeKeywords = metadata.keywords ? metadata.keywords.join(",").replace(/"/g, '""') : '';
      const labelText = metadata.platform === 'shutterstock' ? 'Description' : 'Title';
      csvContent = `Filename,${labelText},Keywords,Category\n"${filename}","${safeTitle}","${safeKeywords}","${metadata.category}"`;
    }
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${file?.name?.split('.')[0] || 'metadata'}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopy = (text: string | undefined, label: string) => {
    if (!text) {
      toast.error(`Nothing to copy for ${label}`);
      return;
    }
    navigator.clipboard.writeText(text).then(() => {
      toast.success(`${label} copied to clipboard!`);
    }).catch(() => {
      toast.error(`Failed to copy ${label}`);
    });
  };

  useEffect(() => {
    let tMax = 200, tMin = 20, kMax = 50, kMin = 5;
    if (platform === 'adobe') { tMax = 200; kMax = 49; kMin = 5; }
    else if (platform === 'shutterstock') { tMax = 2048; kMax = 50; kMin = 7; }
    else if (platform === 'freepik') { tMax = 100; tMin = 5; kMax = 50; kMin = 5; }
    else if (platform === 'both') { tMax = 200; kMax = 49; kMin = 7; }

    const curTitle = titleLength[0] || (platform === 'freepik' ? 85 : 157);
    const curDesc = descriptionLength[0] || 200;
    const curKw = keywordCount[0] || (platform === 'freepik' ? 40 : 41);

    if (curTitle > tMax) setTitleLength([tMax]);
    else if (curTitle < tMin) setTitleLength([tMin]);
    
    if (curDesc > 2048) setDescriptionLength([2048]);
    else if (curDesc < 20) setDescriptionLength([20]);
    
    if (curKw > kMax) setKeywordCount([kMax]);
    else if (curKw < kMin) setKeywordCount([kMin]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platform]);

  let maxTitleLength = 200;
  let minTitleLength = 20;
  let maxKeywords = 50;
  let minKeywords = 5;

  if (platform === 'adobe') {
    maxTitleLength = 200;
    maxKeywords = 49;
    minKeywords = 5;
  } else if (platform === 'shutterstock') {
    maxTitleLength = 2048;
    maxKeywords = 50;
    minKeywords = 7;
  } else if (platform === 'freepik') {
    maxTitleLength = 100;
    minTitleLength = 5;
    maxKeywords = 50;
    minKeywords = 5;
  } else if (platform === 'both') {
    maxTitleLength = 200;
    maxKeywords = 49;
    minKeywords = 7;
  }

  if (!user) return null;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-medium tracking-tight">Welcome, {user.name}</h2>
          <p className="text-muted-foreground">Upload an image to generate SEO metadata.</p>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        <SettingsSidebar 
          platform={platform} setPlatform={setPlatform}
          titleLength={titleLength} setTitleLength={setTitleLength} maxTitleLength={maxTitleLength} minTitleLength={minTitleLength}
          descriptionLength={descriptionLength} setDescriptionLength={setDescriptionLength}
          keywordCount={keywordCount} setKeywordCount={setKeywordCount} maxKeywords={maxKeywords} minKeywords={minKeywords}
          prefix={prefix} setPrefix={setPrefix}
          suffix={suffix} setSuffix={setSuffix}
          negativeTitleWords={negativeTitleWords} setNegativeTitleWords={setNegativeTitleWords}
          negativeKeywords={negativeKeywords} setNegativeKeywords={setNegativeKeywords}
          isAi={isAi} setIsAi={setIsAi}
          aiModel={aiModel} setAiModel={setAiModel}
          customPrompt={customPrompt} setCustomPrompt={setCustomPrompt}
        />

        <div className="flex-1 flex flex-col gap-6">
          <UploadSection 
            file={file} setFile={setFile}
            previewUrl={previewUrl} setPreviewUrl={setPreviewUrl}
            imageDimensions={imageDimensions} setImageDimensions={setImageDimensions}
            metadata={metadata} setMetadata={setMetadata}
            uploading={uploading} handleUpload={handleUpload}
            dropzone={{ getRootProps, getInputProps, isDragActive } as any}
          />
          
          <GeneratedResults 
            metadata={metadata}
            handleDownloadTXT={handleDownloadTXT}
            handleDownloadCSV={handleDownloadCSV}
            handleCopy={handleCopy}
            handleRegenerate={handleRegenerate}
            isRegenerating={isRegenerating}
          />
        </div>
      </div>
    </div>
  );
}
