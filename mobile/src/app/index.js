import { useCallback, useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { fetchNewsFeed, formatDate } from "../newsFeed";

export default function NewsListScreen() {
  const [articles, setArticles] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadFeed = useCallback(async () => {
    try {
      const feed = await fetchNewsFeed();
      setArticles(feed);
      setError("");
    } catch (requestError) {
      setError(requestError.message || "Could not load the news feed.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchNewsFeed().then((feed) => {
      if (!active) return;
      setArticles(feed);
      setError("");
    }).catch((requestError) => {
      if (active) setError(requestError.message || "Could not load the news feed.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(
    () => ["All", ...new Set(articles.map((article) => article.category).filter(Boolean))],
    [articles]
  );
  const visibleArticles = useMemo(
    () => selectedCategory === "All"
      ? articles
      : articles.filter((article) => article.category === selectedCategory),
    [articles, selectedCategory]
  );

  function refreshFeed() {
    setRefreshing(true);
    loadFeed();
  }

  function retryFeed() {
    setLoading(true);
    loadFeed();
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Text style={styles.brand}>VALLEY EXPRESS NEWS</Text>
        <Text style={styles.edition}>LOCAL NEWS · LATEST STORIES</Text>
      </View>
      <View style={styles.listHeading}>
        <Text style={styles.heading}>Latest News</Text>
        <Pressable onPress={refreshFeed} accessibilityRole="button" disabled={refreshing}>
          <Text style={styles.refresh}>{refreshing ? "Updating…" : "Refresh"}</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryList}>
        {categories.map((category) => (
          <Pressable
            key={category}
            onPress={() => setSelectedCategory(category)}
            style={[styles.categoryChip, selectedCategory === category && styles.categoryChipSelected]}
          >
            <Text style={[styles.categoryChipText, selectedCategory === category && styles.categoryChipTextSelected]}>
              {category}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {loading && !articles.length ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#9d2529" />
          <Text style={styles.message}>Loading latest news…</Text>
        </View>
      ) : error && !articles.length ? (
        <View style={styles.centered}>
          <Text style={styles.error}>{error}</Text>
          <Text style={styles.message}>Check the RSS URL and your network connection.</Text>
          <Pressable onPress={retryFeed} style={styles.retryButton}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={visibleArticles}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.feedList}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshFeed} tintColor="#9d2529" />}
          ListHeaderComponent={error ? <Text style={styles.errorBanner}>{error}</Text> : null}
          ListEmptyComponent={<Text style={styles.message}>No news in this category yet.</Text>}
          renderItem={({ item }) => (
            <Pressable
              style={styles.articleCard}
              onPress={() => router.push({ pathname: "/article/[slug]", params: { slug: item.slug } })}
              accessibilityRole="button"
            >
              {item.mediaUrl && item.mediaType === "image" && (
                <Image source={{ uri: item.mediaUrl }} style={styles.cardImage} resizeMode="cover" />
              )}
              {item.mediaType === "video" && <Text style={styles.videoLabel}>VIDEO</Text>}
              <Text style={styles.category}>{item.category || "News"}</Text>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardSummary} numberOfLines={3}>{item.summary}</Text>
              <Text style={styles.date}>{formatDate(item.publishedAt)}</Text>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f7f4ed"
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#cfc8ba"
  },
  brand: {
    color: "#181816",
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 1.1
  },
  edition: {
    marginTop: 4,
    color: "#68645d",
    fontSize: 10,
    letterSpacing: 1.2
  },
  listHeading: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  heading: {
    color: "#181816",
    fontSize: 24,
    fontWeight: "800"
  },
  refresh: {
    color: "#9d2529",
    fontWeight: "700",
    padding: 8
  },
  categoryList: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8
  },
  categoryChip: {
    borderWidth: 1,
    borderColor: "#cfc8ba",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 7
  },
  categoryChipSelected: {
    backgroundColor: "#181816",
    borderColor: "#181816"
  },
  categoryChipText: {
    color: "#4b4944",
    fontSize: 13
  },
  categoryChipTextSelected: {
    color: "#fff"
  },
  feedList: {
    paddingHorizontal: 16,
    paddingBottom: 28
  },
  articleCard: {
    marginBottom: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e1dbd0",
    borderRadius: 8,
    backgroundColor: "#fff"
  },
  cardImage: {
    width: "100%",
    height: 190,
    borderRadius: 5,
    marginBottom: 12,
    backgroundColor: "#e8e4dc"
  },
  category: {
    marginBottom: 6,
    color: "#9d2529",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    textTransform: "uppercase"
  },
  videoLabel: {
    alignSelf: "flex-start",
    marginBottom: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 3,
    backgroundColor: "#181816",
    color: "#fff",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1
  },
  cardTitle: {
    marginBottom: 8,
    color: "#181816",
    fontSize: 19,
    fontWeight: "800",
    lineHeight: 25
  },
  cardSummary: {
    color: "#4b4944",
    fontSize: 15,
    lineHeight: 22
  },
  date: {
    marginTop: 10,
    color: "#77736d",
    fontSize: 11
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12
  },
  message: {
    color: "#68645d",
    textAlign: "center",
    fontSize: 14
  },
  error: {
    color: "#9d2529",
    textAlign: "center",
    fontWeight: "700"
  },
  errorBanner: {
    marginBottom: 12,
    color: "#9d2529",
    textAlign: "center",
    fontWeight: "700"
  },
  retryButton: {
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 5,
    backgroundColor: "#181816"
  },
  retryText: {
    color: "#fff",
    fontWeight: "700"
  }
});
