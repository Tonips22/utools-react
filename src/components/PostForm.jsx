import { useState, useEffect, useRef } from "react";
import { addToast } from "@lib/toast.js";
import {
  getAllCategories, userCreatePost, getPostById, updatePost, updatePostCategories,
  uploadPostImage, deleteImageSafe,
} from "@lib/db.js";
import { optimizeImage, formatBytes } from "@lib/images.js";
import { useAuthStore } from "@store/authStore.ts";
import Label from "@components/Label.jsx";
import Button from "@components/Button.jsx";
import Modal from "@components/Modal.jsx";
import Post from "@components/Post.jsx";
import { safeUrl } from "@lib/url.js";

export default function PostForm({ isNewPost = true, setActiveForm, postId = null, onPostCreated, onPostUpdated }) {
  const user = useAuthStore((state) => state.user);
  const titleText = isNewPost ? "New Post" : "Edit Post";
  const buttonText = isNewPost ? "Create" : "Save";

  // Estados del form
  const [allCategories, setAllCategories] = useState([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Campos controlados
  const [title, setTitle] = useState("");
  const [link, setLink] = useState("");
  const [description, setDescription] = useState("");
  const [currentImageUrl, setCurrentImageUrl] = useState(""); // imagen ya guardada (al editar)

  // Imagen nueva: ya optimizada, lista para subir
  const [newImage, setNewImage] = useState(null); // { blob, type, ext, width, height, originalSize, previewUrl }
  const [processingImage, setProcessingImage] = useState(false);
  const fileInputRef = useRef(null);

  const previewImage = newImage?.previewUrl || currentImageUrl;

  // Liberar la URL temporal de la vista previa cuando cambie o se desmonte
  useEffect(() => {
    const url = newImage?.previewUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [newImage]);

  // Carga categorías y, si se edita, el post
  useEffect(() => {
    getAllCategories()
      .then(setAllCategories)
      .catch(err => {
        console.error(err);
        addToast({ title: "Error", description: "Impossible to load categories", color: "danger" });
      });

    if (!isNewPost && postId) {
      getPostById(postId)
        .then(post => {
          setTitle(post.titulo);
          setLink(post.enlace);
          setDescription(post.descripcion);
          setCurrentImageUrl(post.imagen || "");
          setSelectedCategoryIds(post.post_categories.map((rel) => rel.categories.id));
        })
        .catch(err => {
          console.error(err);
          addToast({ title: "Error", description: "Could not load post", color: "danger" });
        });
    }
  }, [isNewPost, postId]);

  // Toggle categorías (guarda sólo el id)
  const handleCategoryChange = (categoryName, checked) => {
    const cat = allCategories.find(c => c.nombre === categoryName);
    if (!cat) return;
    setSelectedCategoryIds(prev =>
      checked ? [...prev, cat.id] : prev.filter(id => id !== cat.id)
    );
  };

  // Optimiza la imagen en cuanto se elige (redimensiona + WebP)
  const handleImageFile = async (file) => {
    if (!file) return;
    setProcessingImage(true);
    try {
      const optimized = await optimizeImage(file);
      setNewImage({
        ...optimized,
        originalSize: file.size,
        previewUrl: URL.createObjectURL(optimized.blob),
      });
    } catch (err) {
      addToast({ title: "Invalid image", description: err.message, color: "warning" });
    } finally {
      setProcessingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Drag & drop handlers
  const handleDragOver = e => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop = e => {
    e.preventDefault();
    setIsDragging(false);
    handleImageFile(e.dataTransfer.files[0]);
  };
  const handleFileChange = e => handleImageFile(e.target.files[0]);

  // Validación del formulario antes de mostrar el modal
  const handleSubmitClick = (e) => {
    e.preventDefault();

    if (!user) {
      addToast({ title: "Access denied", description: "You must be logged in", color: "danger" });
      return;
    }
    if (!title.trim() || !link.trim() || !description.trim() || selectedCategoryIds.length === 0) {
      addToast({ title: "Incomplete fields", description: "Fill in all fields and choose a category", color: "warning" });
      return;
    }
    if (!safeUrl(link)) {
      addToast({ title: "Invalid link", description: "Enter a valid http(s) URL, e.g. https://example.com", color: "warning" });
      return;
    }
    if (!newImage && !currentImageUrl) {
      addToast({ title: "Image required", description: "Upload an image for your post", color: "warning" });
      return;
    }
    if (processingImage) return;

    setShowSubmitModal(true);
  };

  // Guardar. Orden seguro: subir imagen nueva → guardar post → borrar imagen vieja.
  // Si algo falla, se limpia la imagen recién subida y la antigua sigue intacta.
  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    let uploadedUrl = null;

    try {
      if (newImage) {
        uploadedUrl = await uploadPostImage(user.id, newImage);
      }

      if (isNewPost) {
        await userCreatePost(title.trim(), description.trim(), safeUrl(link), uploadedUrl, user.id, selectedCategoryIds);
        addToast({ title: "Post created", description: "It will be visible once it's reviewed", color: "success" });
        onPostCreated?.();
      } else {
        const updatedFields = {
          titulo: title.trim(),
          descripcion: description.trim(),
          enlace: safeUrl(link),
          estado: "pending",
        };
        if (uploadedUrl) updatedFields.imagen = uploadedUrl;

        await updatePost(postId, updatedFields);
        await updatePostCategories(postId, selectedCategoryIds);

        if (uploadedUrl && currentImageUrl) {
          await deleteImageSafe(currentImageUrl);
        }
        addToast({ title: "Post updated", description: "Changes saved and sent for review", color: "success" });
        onPostUpdated?.();
      }

      setActiveForm(false);
    } catch (err) {
      console.error(err);
      if (uploadedUrl) await deleteImageSafe(uploadedUrl);
      addToast({ title: "Error", description: err?.message || "Could not save post", color: "danger" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelClick = () => {
    setShowCancelModal(true);
  };


  return (
    <div className="grid grid-cols-1 md:grid-cols-2 p-8 rounded-2xl font-primary gap-6 w-full h-full mx-auto overflow-auto scrollbar-hide">

      <form onSubmit={handleSubmitClick} className="flex flex-col gap-6 text-sm">
        <h1 className="text-2xl font-bold text-white">{titleText}</h1>
        {/* Title + Link */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="hoverable flex flex-col gap-2">
            <label className="text-white/80">Title <span className="text-pink">*</span></label>
            <input
              value={title}
              onChange={e => setTitle(e.target.value)}
              required
              className="w-full p-2 rounded-md border border-white focus:border-pink outline-none"
            />
          </div>
          <div className="hoverable flex flex-col gap-2">
            <label className="text-white/80">Link <span className="text-pink">*</span></label>
            <input
              value={link}
              onChange={e => setLink(e.target.value)}
              placeholder="www.example.com"
              required
              className="w-full p-2 rounded-md border border-white focus:border-pink outline-none placeholder:italic"
            />
          </div>
        </div>

        {/* Description */}
        <div className="hoverable flex flex-col gap-2">
          <label className="text-white/80">Description <span className="text-pink">*</span></label>
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            rows="4"
            required
            className="w-full p-2 border border-white rounded-md bg-transparent focus:border-pink outline-none"
          />
        </div>

        {/* Categories */}
        <div className="hoverable flex flex-col gap-2">
          <label className="text-white/80">Categories <span className="text-pink">*</span></label>
          <div className="flex flex-wrap gap-2">
            {allCategories.map(cat => (
              <Label
                key={cat.id}
                color={cat.color}
                text={cat.nombre}
                hasCheckBox
                isChecked={selectedCategoryIds.includes(cat.id)}
                onChange={handleCategoryChange}
              />
            ))}
          </div>
        </div>

        {/* Image upload: se optimiza en el navegador antes de subir */}
        <div className="hoverable flex flex-col gap-2 border border-dashed border-white/40 p-4 rounded-lg">
          <label className="text-white/80">Image <span className="text-pink">*</span></label>
          <div
            role="button"
            tabIndex={0}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={e => (e.key === "Enter" || e.key === " ") && fileInputRef.current?.click()}
            style={{
              backgroundImage: previewImage ? `url(${previewImage})` : "none",
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
            className={`
              relative flex items-center justify-center w-full h-40 rounded-lg cursor-pointer
              transition-all duration-200
              ${isDragging
                ? "border-pink bg-pink/10"
                : previewImage
                ? "border-transparent"
                : "border-dashed border-white/40 hover:border-pink hover:bg-pink/5"
              }
            `}
          >
            <div className="absolute inset-0 bg-black/30 rounded-lg flex items-center justify-center">
              <span className="text-white text-sm">
                {processingImage
                  ? "Optimizing image..."
                  : previewImage ? "Change image" : "Click or drag & drop an image"}
              </span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>
          <p className="text-xs text-white/60 italic">
            {newImage
              ? `Optimized: ${formatBytes(newImage.originalSize)} → ${formatBytes(newImage.blob.size)} (${newImage.width}×${newImage.height})`
              : "PNG, JPG, WebP, AVIF or GIF. It will be resized and compressed automatically."}
          </p>
        </div>

        {/* Buttons */}
        <div className="flex gap-4">
          <Button
            onClick={handleCancelClick}
            type="danger"
            className="min-w-[100px]"
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            htmlType="submit"
            className="min-w-[100px]"
            disabled={submitting || processingImage}
          >
            {submitting ? "Saving..." : buttonText}
          </Button>
        </div>
      </form>

      <Modal
        isOpen={showSubmitModal}
        onClose={() => setShowSubmitModal(false)}
        onConfirm={handleSubmit}
        title={isNewPost ? "Create Post" : "Update Post"}
        message={isNewPost 
          ? "Are you sure you want to create this post? It will be submitted for review." 
          : "Are you sure you want to save the changes to this post? It will be resubmitted for review."}
        confirmText={isNewPost ? "Create" : "Save"}
        cancelText="Cancel"
      />

      <Modal
        isOpen={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        onConfirm={() => setActiveForm(false)}
        title="Cancel Changes"
        message="Are you sure you want to cancel? All unsaved changes will be lost."
        confirmText="Yes, Cancel"
        cancelText="Keep Editing"
        danger={true}
      />

      {/* Preview (sólo en pantallas grandes) */}
      <div className="hidden md:flex flex-col items-center justify-center gap-4">
        <h3 className="text-white text-lg font-bold">Preview</h3>
        <div className="w-full max-w-sm">
          <Post
            id={postId}
            title={title || "Enter a title..."}
            link={link || "#"}
            image={previewImage || "/wallpaper.webp"}
            categories={
              // Convertir selectedCategoryIds a la estructura esperada por Post
              selectedCategoryIds.map(categoryId => {
                const category = allCategories.find(cat => cat.id === categoryId);
                return category ? {
                  categories: {
                    nombre: category.nombre,
                    color: category.color
                  }
                } : null;
              }).filter(Boolean) // Filtrar nulls
            }
            noLink={true}
          >
            {description || "Enter a description..."}
          </Post>
        </div>
        <p className="text-xs text-white/60 text-center italic">
          This is how your post will look once published
        </p>
      </div>
    </div>
  );
}
