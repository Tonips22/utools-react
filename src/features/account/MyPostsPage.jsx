import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/features/auth/authStore";
import Post from "./ManagedPostCard.jsx";
import Button from "@/ui/Button";
import Skeleton from "@/ui/Skeleton";
import { getUserPosts } from "@/lib/db";
import { useNavigate } from "react-router";
import { WandSparkles } from "lucide-react";

export default function MyPosts() {
    const user = useAuthStore((state) => state.user);
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();
    const SKELETON_COUNT = 8;

    // Carga (o recarga) los posts del usuario. No marca loading=true:
    // la primera vez ya empieza en true y las recargas no muestran skeletons.
    const loadPosts = useCallback(() => {
        if (!user) return;
        getUserPosts(user.id)
            .then(setPosts)
            .catch((error) => console.error("Error fetching posts:", error))
            .finally(() => setLoading(false));
    }, [user]);

    useEffect(() => {
        loadPosts();
    }, [loadPosts]);



    return (
        <div className="flex-1 p-8">
            <title>My Posts | Utools</title>
            <div className="mb-8 flex justify-between items-center">
                <h1 className="font-primary text-5xl">My Posts</h1>
                <Button
                    onClick={() => navigate("/submit")}
                    className="font-semibold text-white"
                >
                    <WandSparkles size={18} />
                    <span>New Post</span>
                </Button>
            </div>

            <main className="min-h-[60vh] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {loading ? (
                  Array.from({ length: SKELETON_COUNT }).map((_, index) => (
                    <Skeleton key={index} />
                  ))
                ) : posts.length > 0 ? (
                posts.map((post) => (
                    <Post
                      key={post.id}
                      id={post.id}
                      title={post.titulo}
                      link={post.enlace}
                      image={post.imagen}
                      categories={post.post_categories}
                      showStatus={true}
                      status={post.estado}
                      onPostDeleted={loadPosts}
                    >
                    {post.descripcion}
                    </Post>
                ))
                ) : (
                <div className="col-span-full flex flex-col items-center justify-center gap-4 py-12">
                    <p className="text-2xl font-primary text-white/60">You don't have any posts yet</p>
                    <Button onClick={() => navigate("/submit")} className="text-white">
                        Create your first post
                    </Button>
                </div>
                )}
            </main>
        </div>
    );
}
